import type Phaser from 'phaser';
import { TILE_SHEETS } from '../systems/assets';
import type { Achievement } from '../systems/achievements';
import type { Sketch } from './sketch';

const TILE = 16;
/** Szary obrazek jest trochę ciemniejszy, żeby nie świecił obok kolorowych. */
const GREY_BRIGHTNESS = 0.8;

/** Szara kopia kafelka: rysowana raz, potem brana z pamięci. */
function greyTileTexture(scene: Phaser.Scene, sheet: string, frame: number): string {
  const key = `grey-${sheet}-${String(frame)}`;
  if (scene.textures.exists(key)) return key;
  const canvas = scene.textures.createCanvas(key, TILE, TILE);
  if (canvas === null) return key;
  canvas.drawFrame(sheet, frame, 0, 0);
  const pixels = canvas.context.getImageData(0, 0, TILE, TILE);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const grey = (data[i]! * 0.3 + data[i + 1]! * 0.59 + data[i + 2]! * 0.11) * GREY_BRIGHTNESS;
    data[i] = data[i + 1] = data[i + 2] = Math.round(grey);
  }
  canvas.context.putImageData(pixels, 0, 0);
  canvas.refresh();
  return key;
}

/** Obrazek osiągnięcia: kolorowy po zdobyciu, wcześniej szary (W-136). */
export function drawAchievementIcon(
  sketch: Sketch,
  item: Achievement,
  x: number,
  y: number,
  scale: number,
  earned: boolean,
): void {
  const { key } = TILE_SHEETS[item.icon.sheet];
  if (earned) sketch.image(key, x, y, scale, item.icon.frame);
  else sketch.image(greyTileTexture(sketch.scene, key, item.icon.frame), x, y, scale);
}
