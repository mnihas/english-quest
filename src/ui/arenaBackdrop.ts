import Phaser from 'phaser';
import {
  ARENA_CROWD_GROUPS,
  paintArenaBackdrop,
  paintArenaCrowd,
} from '../systems/arenaArt';
import { ARENA_ART } from '../systems/gameData';
import {
  bottom,
  centerX as rectCenterX,
  centerY as rectCenterY,
  type BattleLayout,
} from '../systems/layout';
import { ART_SCALE } from '../systems/pixelBuffer';
import { ensureArtTexture } from './artTextures';

const TOP_BAR_COLOR = 0x14121f;
const TOP_LINE_COLOR = 0x3f2631;
const PANEL_COLOR = 0x1b1730;
const SHADOW_COLOR = 0x3f2631;
const DIM_ALPHA = 0.78;
const CROWD_BOB_MS = 230;
const CROWD_PERIOD_MS = 700;
const CROWD_DELAY_MS = 240;
const INTENT_SIZE = 26;

/**
 * Tło areny (W-114): mur z chorągwiami i widownia rysowane z `arenaArt.json`,
 * ciemne tabliczki pod napisami oraz cienie pod postaciami.
 * Tło nie przyjmuje dotknięć i nie używa ziarna gry.
 */
export class ArenaBackdrop {
  private readonly scene: Phaser.Scene;
  private readonly image: Phaser.GameObjects.Image;
  private readonly crowdImages: Phaser.GameObjects.Image[] = [];
  private readonly boards: Phaser.GameObjects.Graphics;
  private readonly shadows: Phaser.GameObjects.Ellipse[] = [];
  private readonly overlay: Phaser.GameObjects.Graphics;
  private textureKeys: string[] = [];
  private paintedKey = '';

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.image = scene.add
      .image(0, 0, '__DEFAULT')
      .setOrigin(0, 0)
      .setScale(ART_SCALE)
      .setDepth(-10)
      .setVisible(false);

    for (let group = 0; group < ARENA_CROWD_GROUPS; group += 1) {
      const crowd = scene.add
        .image(0, 0, '__DEFAULT')
        .setOrigin(0, 0)
        .setScale(ART_SCALE)
        .setDepth(-9)
        .setVisible(false);
      this.crowdImages.push(crowd);
      scene.tweens.add({
        targets: crowd,
        y: -ART_SCALE,
        duration: CROWD_BOB_MS,
        yoyo: true,
        repeat: -1,
        repeatDelay: CROWD_PERIOD_MS - CROWD_BOB_MS * 2,
        delay: group * CROWD_DELAY_MS,
        ease: 'Sine.easeInOut',
      });
    }

    this.boards = scene.add.graphics().setDepth(-8);
    for (let index = 0; index < 2; index += 1) {
      this.shadows.push(
        scene.add.ellipse(0, 0, 112, 16, SHADOW_COLOR, 0.35).setDepth(-7).setVisible(false),
      );
    }
    this.overlay = scene.add.graphics().setDepth(-7).setVisible(false);
  }

  /**
   * Rysuje tło i tabliczki; przy nagrodzie i końcu runy przyciemnia całą arenę.
   * `cleared` zdejmuje tablicę ze środka i cień wroga, gdy wchodzi tam Czekuś (W-181).
   */
  layout(l: BattleLayout, height: number, dimmed: boolean, cleared = false): void {
    const width = l.width;
    const screenHeight = Math.max(1, Math.round(height));
    const key = `${String(width)}x${String(screenHeight)}`;
    if (key !== this.paintedKey) {
      this.paint(width, screenHeight, key);
    }

    this.boards.clear();
    if (dimmed) {
      this.boards.setVisible(false);
      for (const shadow of this.shadows) shadow.setVisible(false);
      this.overlay
        .setVisible(true)
        .clear()
        .fillStyle(TOP_BAR_COLOR, DIM_ALPHA)
        .fillRect(0, 0, width, screenHeight);
      return;
    }

    this.overlay.setVisible(false).clear();
    this.boards.setVisible(true);

    // Pasek górny na całą szerokość i linia pod nim.
    this.boards.fillStyle(TOP_BAR_COLOR, 0.9);
    this.boards.fillRect(0, 0, width, l.topBar.height);
    this.boards.fillStyle(TOP_LINE_COLOR, 1);
    this.boards.fillRect(0, l.topBar.height, width, 3);

    // Blok wroga: od zapowiedzi akcji do końca paska życia.
    const enemyLeft = l.enemyName.x - 46;
    const enemyRight = l.enemyHealth.x + l.enemyHealth.width + 6;
    const enemyTop = rectCenterY(l.enemyName) - INTENT_SIZE / 2;
    const enemyBottom = l.enemyHealth.y + l.enemyHealth.height + 6;
    this.boards.fillStyle(TOP_BAR_COLOR, 0.86);
    this.boards.fillRoundedRect(
      enemyLeft,
      enemyTop,
      Math.max(1, enemyRight - enemyLeft),
      Math.max(1, enemyBottom - enemyTop),
      8,
    );

    // Tablica na środku: od nad napisem „Twoja tura…” do pod stołem.
    const boardLeft = l.table.x - 8;
    const boardTop = l.prompt.y - 1;
    const boardWidth = l.table.width + 16;
    const boardBottom = l.table.y + l.table.height + 4;
    if (!cleared) {
      this.boards.fillStyle(PANEL_COLOR, 0.9);
      this.boards.fillRoundedRect(
        boardLeft,
        boardTop,
        boardWidth,
        Math.max(1, boardBottom - boardTop),
        10,
      );
    }

    // Cienie pod bohaterem i wrogiem.
    const heroShadow = this.shadows[0];
    const enemyShadow = this.shadows[1];
    if (heroShadow !== undefined) {
      heroShadow
        .setPosition(rectCenterX(l.hero), bottom(l.hero) - 5)
        .setVisible(true);
    }
    if (enemyShadow !== undefined) {
      enemyShadow
        .setPosition(rectCenterX(l.enemySprite), bottom(l.enemySprite) - 5)
        .setVisible(!cleared);
    }
  }

  /** Zwalnia tekstury po wyjściu ze sceny. */
  release(): void {
    this.removeTextures();
    this.paintedKey = '';
  }

  private paint(width: number, height: number, key: string): void {
    this.paintedKey = key;
    this.image.setTexture('__DEFAULT');
    for (const crowd of this.crowdImages) crowd.setTexture('__DEFAULT');
    this.removeTextures();

    const backdropKey = `arena-backdrop-${key}`;
    ensureArtTexture(this.scene, backdropKey, () =>
      paintArenaBackdrop(ARENA_ART, width, height),
    );
    this.textureKeys.push(backdropKey);
    this.image.setTexture(backdropKey).setVisible(true);

    for (let group = 0; group < ARENA_CROWD_GROUPS; group += 1) {
      const crowdKey = `arena-crowd-${String(group)}-${key}`;
      ensureArtTexture(this.scene, crowdKey, () =>
        paintArenaCrowd(ARENA_ART, width, height, group),
      );
      this.textureKeys.push(crowdKey);
      this.crowdImages[group]?.setTexture(crowdKey).setVisible(true);
    }
  }

  private removeTextures(): void {
    for (const key of this.textureKeys) {
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
    this.textureKeys = [];
  }
}
