import Phaser from 'phaser';
import { POTATO_ART } from '../systems/assets';
import { potatoFrame } from '../systems/potatoes';

const { potatoes, backgrounds } = POTATO_ART;
/** Miejsce ziemniaka na tle: lewy górny róg rysunku, w pikselach tła. */
export const POTATO_X = 22;
export const POTATO_Y = 15;
const HIDDEN_COLOR = 0x453d6b;
const GOLD_TINT = 0xffe49a;

export function potatoImage(scene: Phaser.Scene, id: string, scale: number): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, potatoes.key, potatoFrame(id)).setScale(scale);
}

export function potatoBackground(
  scene: Phaser.Scene,
  id: string,
  scale: number,
): Phaser.GameObjects.Image {
  return scene.add
    .image(0, 0, backgrounds.key, potatoFrame(id))
    .setOrigin(0, 0)
    .setScale(scale);
}

/**
 * Obrazek na kartkę: wycinek tła z ziemniakiem na środku, od punktu (x, y).
 * Zdobyta kartka ma tło, a niezdobyta tylko ciemny kształt.
 */
export function potatoPicture(
  scene: Phaser.Scene,
  id: string,
  area: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  scale: number,
  kind: 'none' | 'normal' | 'gold',
): Phaser.GameObjects.Image[] {
  const columns = Math.floor(area.width / scale);
  const rows = Math.min(backgrounds.height, Math.floor(area.height / scale));
  // Ziemniak stoi na środku; przy wąskim tle wycinek nie wychodzi poza lewą krawędź.
  const cropX = Math.max(0, Math.round(POTATO_X + potatoes.width / 2 - columns / 2));
  const cropY = Math.min(backgrounds.height - rows, Math.max(0, POTATO_Y + potatoes.height + 1 - rows));
  const left = area.x + Math.floor((area.width - columns * scale) / 2) - cropX * scale;
  const top = area.y - cropY * scale;
  const potato = potatoImage(scene, id, scale)
    .setOrigin(0, 0)
    .setPosition(left + POTATO_X * scale, top + POTATO_Y * scale);
  if (kind === 'none') {
    potato.setTint(HIDDEN_COLOR).setTintMode(Phaser.TintModes.FILL);
    return [potato];
  }
  const back = potatoBackground(scene, id, scale)
    .setCrop(cropX, cropY, columns, rows)
    .setPosition(left, top);
  if (kind === 'gold') back.setTint(GOLD_TINT);
  return [back, potato];
}
