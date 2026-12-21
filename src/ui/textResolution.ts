import Phaser from 'phaser';

/**
 * Rozdzielczość, w jakiej Phaser rysuje tekst do swojej tekstury.
 * To devicePixelRatio × współczynnik skalowania gry (canvas → ekran),
 * aktualizowany przy każdym resize, żeby litery były ostre na HiDPI.
 */
let currentResolution = 2;

export function computeTextResolution(scene: Phaser.Scene): number {
  const dpr =
    typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const scale = scene.scale.displayScale?.x;
  const factor = scale !== undefined && scale > 0 ? scale : 1;
  return Math.max(1, dpr * factor);
}

/**
 * Przelicza rozdzielczość tekstów po zmianie rozmiaru okna i od razu
 * ustawia ją wszystkim istniejącym obiektom Text w scenie.
 */
export function updateTextResolution(scene: Phaser.Scene): number {
  currentResolution = computeTextResolution(scene);
  for (const child of scene.children.list) {
    if (child instanceof Phaser.GameObjects.Text) {
      child.setResolution(currentResolution);
    }
  }
  return currentResolution;
}

/** Tworzy obiekt Text z ostrą rozdzielczością i pozycją zaokrągloną do pikseli. */
export function crispText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  content: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  return scene.add
    .text(Math.round(x), Math.round(y), content, style)
    .setResolution(currentResolution);
}
