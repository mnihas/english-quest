import type Phaser from 'phaser';

/**
 * Rozdzielczość, w jakiej Phaser rysuje tekst do swojej tekstury.
 * Na telefonach z ekranem HiDPI (devicePixelRatio 3) litery są ostre,
 * a nie rozmyte; minimum 2 pokrywa też zwykłe monitory Full HD.
 */
export const TEXT_RESOLUTION =
  typeof window !== 'undefined' && window.devicePixelRatio > 0
    ? Math.max(2, window.devicePixelRatio)
    : 2;

/**
 * Tworzy obiekt Text z ostrą rozdzielczością i pozycją zaokrągloną
 * do pełnych pikseli (ułamkowe współrzędne rozmywają litery).
 */
export function crispText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  content: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  return scene.add
    .text(Math.round(x), Math.round(y), content, style)
    .setResolution(TEXT_RESOLUTION);
}
