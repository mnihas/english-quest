import Phaser from 'phaser';
import { FORGE_ART } from '../systems/assets';
import { ART_SCALE } from '../systems/pixelBuffer';

const FIRE_ANIMATION = 'forge-fire-burning';
const FIRE_FRAME_MS = 140;

/** Wnętrze kuźni: tło, ogień w palenisku i przyciemnienie pod albumem (UI.md 5.7). */
export class ForgeBackdrop {
  private readonly image: Phaser.GameObjects.Image;
  private readonly fire: Phaser.GameObjects.Sprite;
  private readonly shade: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    if (!scene.anims.exists(FIRE_ANIMATION)) {
      scene.anims.create({
        key: FIRE_ANIMATION,
        frames: scene.anims.generateFrameNumbers(FORGE_ART.fire.key),
        frameRate: 1000 / FIRE_FRAME_MS,
        repeat: -1,
      });
    }
    this.image = scene.add
      .image(0, 0, FORGE_ART.backdrop.key)
      .setOrigin(0.5, 0)
      .setScale(ART_SCALE);
    this.fire = scene.add
      .sprite(0, 0, FORGE_ART.fire.key)
      .setOrigin(0, 0)
      .setScale(ART_SCALE)
      .play(FIRE_ANIMATION);
    this.shade = scene.add.rectangle(0, 0, 10, 10, 0x0c0916, 1).setOrigin(0, 0);
  }

  layout(width: number, height: number, centerX: number, shade: number): void {
    this.image.setPosition(centerX, 0);
    this.fire.setPosition(centerX - 414, 192);
    this.shade.setSize(width, height).setAlpha(shade);
  }
}
