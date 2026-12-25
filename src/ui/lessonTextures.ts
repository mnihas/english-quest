import type Phaser from 'phaser';
import { TILE_SHEETS, TILE_SIZE } from '../systems/assets';
import { PixelBuffer } from '../systems/pixelBuffer';
import { ensureArtTexture } from './artTextures';

const SHEET_COLUMNS = 12;
/** Kafelek Kenney z dużym i małym grzybem obok siebie. */
const MUSHROOMS_FRAME = 29;
/** Duży grzyb zajmuje lewe kolumny kafelka. */
const BIG_WIDTH = 10;
/** Resztki obrysu małego grzyba w kolumnach dużego. */
const LEFTOVERS = [[9, 11], [8, 12], [9, 12], [9, 13]] as const;

/**
 * Jeden grzyb na środku obrazka (W-165). W lekcjach liczy się rzeczy na ekranie,
 * a kafelek Kenney pokazuje dwa grzyby naraz.
 */
export function singleMushroomTexture(scene: Phaser.Scene): string {
  return ensureArtTexture(
    scene,
    'lesson-mushroom',
    () => new PixelBuffer(TILE_SIZE, TILE_SIZE),
    (context) => {
      const left = (TILE_SIZE - BIG_WIDTH) / 2;
      context.drawImage(
        scene.textures.get(TILE_SHEETS.town.key).getSourceImage() as CanvasImageSource,
        (MUSHROOMS_FRAME % SHEET_COLUMNS) * TILE_SIZE,
        Math.floor(MUSHROOMS_FRAME / SHEET_COLUMNS) * TILE_SIZE,
        BIG_WIDTH,
        TILE_SIZE,
        left,
        0,
        BIG_WIDTH,
        TILE_SIZE,
      );
      for (const [x, y] of LEFTOVERS) context.clearRect(left + x, y, 1, 1);
    },
  );
}
