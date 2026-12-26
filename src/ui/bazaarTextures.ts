import type Phaser from 'phaser';
import {
  BAZAAR_GEAR_SIZE,
  GOOD_ART_SIZE,
  paintBazaarGear,
  paintGift,
  paintGood,
  paintTeaCup,
} from '../systems/bazaarArt';
import { TILE_SHEETS, TILE_SIZE } from '../systems/assets';
import type { ShelfItem } from '../systems/bazaar';
import type { BazaarUpgradeId, Gift, GoodColor, Regular } from '../systems/bazaarData';
import { PixelBuffer } from '../systems/pixelBuffer';
import { ensureArtTexture } from './artTextures';
import type { Sketch } from './sketch';

const SHEET_COLUMNS = 12;
/** Zakapturzony kafelek ma czerwone oczy wroga; klient ma zwykłe, ciemne. */
const HOODED_FRAME = 111;

type Pixel = readonly [number, number, number];

const DRESS_COLORS: Readonly<Record<'green' | 'blue', Pixel>> = {
  green: [70, 165, 120],
  blue: [80, 140, 220],
};
const DARK_HAIR: Pixel = [90, 60, 60];

function repaint({ frame, tint }: Regular, pixel: Pixel): Pixel {
  const [r, g, b] = pixel;
  if (frame === HOODED_FRAME && r > 150 && g < 90) return [30, 26, 48];
  // Fioletowa suknia.
  if (tint === 'green' || tint === 'blue') {
    return b > r * 0.9 && r > 100 && g < 120 ? DRESS_COLORS[tint] : pixel;
  }
  if (tint === 'brown' && r > 150 && g < 130) return DARK_HAIR;
  return pixel;
}

/** Klient z kafelka Kenney; niektórzy mają zmieniony strój albo włosy. */
export function personTexture(scene: Phaser.Scene, regular: Regular, silhouette = false): string {
  const key = `bazaar-person-${regular.id}${silhouette ? '-unknown' : ''}`;
  return ensureArtTexture(
    scene,
    key,
    () => new PixelBuffer(TILE_SIZE, TILE_SIZE),
    (context) => {
      const { frame } = regular;
      context.drawImage(
        scene.textures.get(TILE_SHEETS.dungeon.key).getSourceImage() as CanvasImageSource,
        (frame % SHEET_COLUMNS) * TILE_SIZE,
        Math.floor(frame / SHEET_COLUMNS) * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE,
        0,
        0,
        TILE_SIZE,
        TILE_SIZE,
      );
      const image = context.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      const { data } = image;
      for (let at = 0; at < data.length; at += 4) {
        if (data[at + 3] === 0) continue;
        const pixel: Pixel = [data[at]!, data[at + 1]!, data[at + 2]!];
        const outline = pixel[0] < 90 && pixel[1] < 60;
        const next: Pixel = silhouette
          ? outline
            ? [30, 26, 48]
            : [74, 66, 112]
          : repaint(regular, pixel);
        data.set(next, at);
      }
      context.putImageData(image, 0, 0);
    },
  );
}

/** Rysuje obrazek ze środkiem w podanym miejscu, `size` pikseli na bok. */
function drawCentered(
  sketch: Sketch,
  key: string,
  centerX: number,
  centerY: number,
  size: number,
): Phaser.GameObjects.Image {
  return sketch.image(key, centerX, centerY, 1).setOrigin(0.5, 0.5).setDisplaySize(size, size);
}

export function drawPerson(
  sketch: Sketch,
  regular: Regular,
  centerX: number,
  centerY: number,
  scale: number,
  silhouette = false,
): void {
  drawCentered(sketch, personTexture(sketch.scene, regular, silhouette), centerX, centerY, TILE_SIZE * scale);
}

/** Towar z bazaru; bez podanego koloru, np. w samouczku, ma zwykłe barwy. */
export function goodTexture(scene: Phaser.Scene, id: string, color: GoodColor | null): string {
  return ensureArtTexture(scene, `bazaar-good-${id}-${color ?? 'plain'}`, () => paintGood(id, color));
}

export function drawGood(
  sketch: Sketch,
  { good, color }: ShelfItem,
  centerX: number,
  centerY: number,
  scale: number,
): Phaser.GameObjects.Image {
  return drawCentered(sketch, goodTexture(sketch.scene, good.id, color), centerX, centerY, GOOD_ART_SIZE * scale);
}

export function giftTexture(scene: Phaser.Scene, { kind, color }: Gift): string {
  return ensureArtTexture(scene, `bazaar-gift-${kind}-${color}`, () => paintGift(kind, color));
}

export function drawGift(
  sketch: Sketch,
  gift: Gift,
  centerX: number,
  centerY: number,
  scale: number,
): void {
  drawCentered(sketch, giftTexture(sketch.scene, gift), centerX, centerY, GOOD_ART_SIZE * scale);
}

export function drawTeaCup(sketch: Sketch, centerX: number, centerY: number, scale: number): void {
  const key = ensureArtTexture(sketch.scene, 'bazaar-tea-cup', paintTeaCup);
  drawCentered(sketch, key, centerX, centerY, GOOD_ART_SIZE * scale);
}

/** Skala rysunku ulepszenia, żeby zajął 96×96. */
export const BAZAAR_GEAR_SCALE = 96 / BAZAAR_GEAR_SIZE;

export function bazaarGearTexture(scene: Phaser.Scene, id: BazaarUpgradeId, level: number): string {
  return ensureArtTexture(scene, `bazaar-gear-${id}-${String(level)}`, () =>
    paintBazaarGear(id, level),
  );
}
