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

/** Drzwi — przycisk „wyjdź z walki” na pasku górnym (W-84). */
export function paintExitIcon(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): void {
  const size = Math.min(width, height);
  const line = Math.max(2, Math.round(size * 0.07));
  const doorW = size * 0.42;
  const doorH = size * 0.64;

  // Rama drzwi.
  graphics.lineStyle(line, ICON_COLOR, 1);
  graphics.strokeRect(-doorW / 2, -doorH / 2, doorW, doorH);

  // Wypełnienie skrzydła drzwi (lekko przygaszone, żeby rama była wyraźna).
  graphics.fillStyle(ICON_COLOR, 0.3);
  graphics.fillRect(
    -doorW / 2 + line,
    -doorH / 2 + line,
    doorW - line * 2,
    doorH - line * 2,
  );

  // Klamka po prawej stronie drzwi.
  graphics.fillStyle(ICON_COLOR, 1);
  graphics.fillCircle(doorW / 2 - line * 2.2, 0, Math.max(1.5, size * 0.05));
}

/** Zębatka — przycisk „Ustawienia” na ekranie startowym (W-80). */
export function paintGearIcon(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): void {
  const size = Math.min(width, height);
  const outer = size * 0.3;
  const tooth = Math.max(3, size * 0.12);
  const toothDistance = outer + tooth * 0.3;

  graphics.fillStyle(ICON_COLOR, 1);
  graphics.fillCircle(0, 0, outer);
  for (let index = 0; index < 8; index += 1) {
    const angle = (index * Math.PI) / 4;
    const cx = Math.cos(angle) * toothDistance;
    const cy = Math.sin(angle) * toothDistance;
    graphics.fillRect(cx - tooth / 2, cy - tooth / 2, tooth, tooth);
  }
  // Dziurka w środku — kolorem tła przycisku, żeby wyglądała jak otwór.
  graphics.fillStyle(0x2a2545, 1);
  graphics.fillCircle(0, 0, outer * 0.42);
}

/**
 * Trzy słupki — przycisk „Postępy” na ekranie głównym (W-110).
 * Wysokości 12, 20 i 28 px, każdy 8 px szerokości, kolory jak w pasku krainy.
 */
export function paintProgressIcon(
  graphics: Phaser.GameObjects.Graphics,
  _width: number,
  _height: number,
): void {
  const barWidth = 8;
  const gap = 4;
  const heights = [12, 20, 28];
  const colors = [0x8b7fd0, 0x5aa9e6, 0x8ef0b0];
  const totalWidth = barWidth * heights.length + gap * (heights.length - 1);
  const bottom = 14;
  for (let index = 0; index < heights.length; index += 1) {
    const height = heights[index]!;
    graphics.fillStyle(colors[index]!, 1);
    graphics.fillRect(-totalWidth / 2 + index * (barWidth + gap), bottom - height, barWidth, height);
  }
}

/**
 * Dymek z literą „A” — wymowa słówka.
 *
 * Celowo inna ikona niż głośnik, żeby nie myliło się z przyciskiem wyciszenia
 * dźwięku (oba stały w tym samym rogu ekranu i wyglądały jak duplikat).
 */
export function paintPronounceIcon(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): void {
  const size = Math.min(width, height);
  const lineWidth = Math.max(2, Math.round(size * 0.05));

  // Dymek mówienia.
  const bubbleWidth = size * 0.68;
  const bubbleHeight = size * 0.46;
  const bubbleTop = -size * 0.36;

  graphics.lineStyle(lineWidth, ICON_COLOR, 1);
  graphics.strokeRoundedRect(
    -bubbleWidth / 2,
    bubbleTop,
    bubbleWidth,
    bubbleHeight,
    size * 0.1,
  );

  // Ogon dymku (w lewo, w dół).
  graphics.beginPath();
  graphics.moveTo(-bubbleWidth * 0.3, bubbleTop + bubbleHeight);
  graphics.lineTo(-bubbleWidth * 0.46, bubbleTop + bubbleHeight + size * 0.15);
  graphics.lineTo(-bubbleWidth * 0.02, bubbleTop + bubbleHeight);
  graphics.strokePath();

  // Litera „A” w dymku — nieco cieńszą linią, żeby przy 56–84 px była czytelna.
  const topY = bubbleTop + bubbleHeight * 0.2;
  const baseY = bubbleTop + bubbleHeight * 0.8;
  const halfWidth = size * 0.115;

  graphics.lineStyle(Math.max(2, Math.round(size * 0.045)), ICON_COLOR, 1);
  graphics.beginPath();
  graphics.moveTo(0, topY);
  graphics.lineTo(-halfWidth, baseY);
  graphics.moveTo(0, topY);
  graphics.lineTo(halfWidth, baseY);
  graphics.moveTo(-halfWidth * 0.5, baseY - (baseY - topY) * 0.35);
  graphics.lineTo(halfWidth * 0.5, baseY - (baseY - topY) * 0.35);
  graphics.strokePath();
}

/** Trójkąt w lewo (-1) albo w prawo (1); VT323 nie ma strzałek. */
export function paintArrowIcon(direction: -1 | 1) {
  return (graphics: Phaser.GameObjects.Graphics, width: number, height: number): void => {
    const half = Math.min(width, height) * 0.22;
    graphics.fillStyle(ICON_COLOR, 1);
    graphics.fillTriangle(-half * direction, -half, -half * direction, half, half * direction, 0);
  };
}
