import type Phaser from 'phaser';
import type { PixelBuffer } from '../systems/pixelBuffer';

/**
 * Zamienia bufor pikseli na teksturę Phasera. Tekstura o tym samym kluczu
 * powstaje tylko raz; `decorate` może dorysować na niej kafelki.
 */
export function ensureArtTexture(
  scene: Phaser.Scene,
  key: string,
  paint: () => PixelBuffer,
  decorate?: (context: CanvasRenderingContext2D) => void,
): string {
  if (scene.textures.exists(key)) return key;
  const buffer = paint();
  const texture = scene.textures.createCanvas(key, buffer.width, buffer.height);
  if (texture === null) return key;
  texture.context.putImageData(new ImageData(buffer.data, buffer.width, buffer.height), 0, 0);
  if (decorate !== undefined) decorate(texture.context);
  texture.refresh();
  return key;
}
