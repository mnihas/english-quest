/**
 * Grafiki kart, których nie ma w paczkach Kenney, rysowane prostymi pikselami
 * w Phaser Graphics. Skala jest celowo „klockowa” — na karcie wygląda jak
 * powiększony sprite 16×16, a nie jak wygładzona ilustracja.
 *
 * Współrzędne zaczynają się w środku (0, 0), całość mieści się w kwadracie `size`.
 */

import Phaser from 'phaser';

const PARCHMENT = 0xf2dfb0;
const PARCHMENT_DARK = 0xc9a86a;
const INK = 0x6b4a24;
const WAX = 0xc0392b;
const STEEL = 0xbfc9d9;
const STEEL_DARK = 0x6f7c92;
const RIM = 0xf2c14e;

function pixel(graphics: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number): void {
  graphics.fillStyle(color, 1);
  graphics.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

/** Zwój na pergaminie — karta „Kontrakt”. */
function paintScroll(graphics: Phaser.GameObjects.Graphics, size: number): void {
  const s = size;
  const bodyW = s * 0.56;
  const bodyH = s * 0.66;
  const left = -bodyW / 2;
  const top = -bodyH / 2;

  // Pergamin i cieńsze brzegi.
  pixel(graphics, left, top, bodyW, bodyH, PARCHMENT);
  pixel(graphics, left, top, bodyW, s * 0.06, PARCHMENT_DARK);
  pixel(graphics, left, top + bodyH - s * 0.06, bodyW, s * 0.06, PARCHMENT_DARK);
  pixel(graphics, left, top, s * 0.05, bodyH, PARCHMENT_DARK);
  pixel(graphics, left + bodyW - s * 0.05, top, s * 0.05, bodyH, PARCHMENT_DARK);

  // Zwoje u góry i u dołu.
  pixel(graphics, left - s * 0.07, top - s * 0.05, bodyW + s * 0.14, s * 0.1, PARCHMENT_DARK);
  pixel(graphics, left - s * 0.07, top + bodyH - s * 0.05, bodyW + s * 0.14, s * 0.1, PARCHMENT_DARK);

  // Zapisane linijki.
  for (let i = 0; i < 4; i += 1) {
    const lineY = top + s * 0.2 + i * s * 0.1;
    const lineW = bodyW * (i === 3 ? 0.55 : 0.74);
    pixel(graphics, left + s * 0.1, lineY, lineW, Math.max(1, s * 0.025), INK);
  }

  // Pieczęć z wosku.
  graphics.fillStyle(WAX, 1);
  graphics.fillCircle(left + bodyW - s * 0.12, top + bodyH - s * 0.15, s * 0.075);
}

/** Duża tarcza z okuciami — karta „Wielka tarcza”. */
function paintBigShield(graphics: Phaser.GameObjects.Graphics, size: number): void {
  const s = size;
  const w = s * 0.6;
  const h = s * 0.72;
  const left = -w / 2;
  const top = -h / 2;

  // Obrzeże.
  graphics.fillStyle(STEEL_DARK, 1);
  graphics.beginPath();
  graphics.moveTo(left, top);
  graphics.lineTo(left + w, top);
  graphics.lineTo(left + w, top + h * 0.52);
  graphics.lineTo(left + w / 2, top + h);
  graphics.lineTo(left, top + h * 0.52);
  graphics.closePath();
  graphics.fillPath();

  // Wnętrze tarczy.
  graphics.fillStyle(STEEL, 1);
  graphics.beginPath();
  graphics.moveTo(left + s * 0.06, top + s * 0.06);
  graphics.lineTo(left + w - s * 0.06, top + s * 0.06);
  graphics.lineTo(left + w - s * 0.06, top + h * 0.5);
  graphics.lineTo(left + w / 2, top + h - s * 0.07);
  graphics.lineTo(left + s * 0.06, top + h * 0.5);
  graphics.closePath();
  graphics.fillPath();

  // Złota klamra i emblemat.
  pixel(graphics, left + w * 0.44, top + s * 0.06, s * 0.06, h - s * 0.2, RIM);
  pixel(graphics, left + s * 0.06, top + h * 0.26, w - s * 0.12, s * 0.06, RIM);

  graphics.fillStyle(RIM, 1);
  graphics.fillCircle(left + w / 2, top + h * 0.4, s * 0.1);
  pixel(graphics, left + w / 2 - s * 0.12, top + h * 0.38, s * 0.24, s * 0.04, WAX);
}

/** Awaryjna grafika: prosty klejnot w kolorze drużyny. */
function paintGem(graphics: Phaser.GameObjects.Graphics, size: number, accent: number): void {
  const s = size * 0.5;
  graphics.fillStyle(accent, 1);
  graphics.beginPath();
  graphics.moveTo(0, -s * 0.7);
  graphics.lineTo(s * 0.7, 0);
  graphics.lineTo(0, s * 0.7);
  graphics.lineTo(-s * 0.7, 0);
  graphics.closePath();
  graphics.fillPath();
  graphics.fillStyle(0xffffff, 0.35);
  graphics.fillTriangle(0, -s * 0.7, s * 0.7, 0, 0, 0);
}

/** Rysuje grafikę karty bez kafelka (art: null). */
export function paintDrawnCardArt(
  graphics: Phaser.GameObjects.Graphics,
  cardId: string,
  size: number,
  accent: number,
): void {
  graphics.clear();
  if (cardId === 'kontrakt') {
    paintScroll(graphics, size);
  } else if (cardId === 'wielka-tarcza') {
    paintBigShield(graphics, size);
  } else {
    paintGem(graphics, size, accent);
  }
}
