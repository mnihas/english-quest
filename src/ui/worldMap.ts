import Phaser from 'phaser';
import { FORGE_ART, HERO_TEXTURE, TILE_SHEETS, TILE_SIZE } from '../systems/assets';
import { ART_SCALE } from '../systems/pixelBuffer';
import {
  ARENA_CROWD,
  ARENA_SAND,
  ORE_SPOTS,
  WORLD_ANCHOR_Y,
  WORLD_CENTER_X,
  WORLD_DOORS,
  WORLD_GROUND_Y,
  WORLD_TILES,
  paintWorldTerrain,
} from '../systems/worldMapArt';
import { ensureArtTexture } from './artTextures';

const MAP_TEXTURE = 'world-map';
const SHEET_COLUMNS = 12;
const WALK_MS = 520;
const HERO_HOME = { x: 169, y: WORLD_GROUND_Y - 2 };

/** Fale i chmury: miejsce startu w pikselach grafiki. */
const WAVES: ReadonlyArray<readonly [number, number]> = [
  [18, 70], [30, 150], [12, 200], [48, 30], [404, 60], [424, 120], [410, 206], [396, 24],
  [120, 24], [330, 26], [60, 226], [380, 226],
];
const CLOUDS: ReadonlyArray<readonly [number, number, number]> = [
  [20, 62, 46000],
  [210, 50, 60000],
  [330, 78, 52000],
];

/**
 * Żywa mapa wyspy pod polami gier (W-104): gotowy obrazek terenu, a na nim
 * zawodnicy na arenie, wagonik, błyski rudy, światło, dym, fale i bohater.
 * Tylko ozdoba — nie przyjmuje dotknięć i nie zna zasad gry.
 */
export class WorldMap {
  private readonly root: Phaser.GameObjects.Container;
  private readonly hero: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    ensureArtTexture(scene, MAP_TEXTURE, paintWorldTerrain, (context) => {
      for (const item of WORLD_TILES) {
        const image = scene.textures.get(TILE_SHEETS[item.sheet].key).getSourceImage();
        const firstRow = item.firstRow ?? 0;
        const rowCount = item.rowCount ?? TILE_SIZE;
        context.drawImage(
          image as CanvasImageSource,
          (item.tile % SHEET_COLUMNS) * TILE_SIZE,
          Math.floor(item.tile / SHEET_COLUMNS) * TILE_SIZE + firstRow,
          TILE_SIZE,
          rowCount,
          item.x,
          item.y,
          TILE_SIZE,
          rowCount,
        );
      }
    });

    this.root = scene.add.container(0, 0).setDepth(0).setScale(ART_SCALE);
    this.root.add(scene.add.image(0, 0, MAP_TEXTURE).setOrigin(0, 0));
    this.addWaves();
    this.addArena();
    this.addMine();
    this.root.add(scene.add.image(180, 65, FORGE_ART.house.key).setOrigin(0, 0));
    this.addSmoke(233, 64);

    this.root.add(this.shadow(HERO_HOME.x, HERO_HOME.y));
    this.hero = scene.add.image(HERO_HOME.x, HERO_HOME.y, HERO_TEXTURE).setOrigin(0.5, 1);
    this.root.add(this.hero);
    scene.tweens.add({
      targets: this.hero,
      scaleY: 0.94,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.addClouds();
  }

  /** Środek wyspy trafia na środek ekranu, a miejsca na górę pól gier. */
  layout(width: number, cardTop: number): void {
    this.root.setPosition(
      Math.round(width / 2 - WORLD_CENTER_X * ART_SCALE),
      Math.round(cardTop - WORLD_ANCHOR_Y * ART_SCALE),
    );
  }

  /** Bohater podbiega do wejścia, potem gra się zaczyna. */
  walkTo(gameId: string, onArrive: () => void): void {
    const door = WORLD_DOORS[gameId];
    if (door === undefined) {
      onArrive();
      return;
    }
    this.hero.setFlipX(door.x < HERO_HOME.x);
    this.scene.tweens.add({
      targets: this.hero,
      y: HERO_HOME.y - 3,
      duration: WALK_MS / 8,
      yoyo: true,
      repeat: 3,
    });
    this.scene.tweens.add({
      targets: this.hero,
      x: door.x,
      duration: WALK_MS,
      onComplete: onArrive,
    });
  }

  private shadow(x: number, y: number): Phaser.GameObjects.Ellipse {
    return this.scene.add.ellipse(x, y - 1, 13, 4, 0x3f2631, 0.35);
  }

  private addWaves(): void {
    WAVES.forEach(([x, y], index) => {
      const wave = this.scene.add.rectangle(x, y, 9, 1, 0xbfe6f5).setAlpha(0);
      this.root.add(wave);
      this.scene.tweens.add({
        targets: wave,
        alpha: 0.8,
        x: x + 5,
        duration: 1500,
        delay: index * 330,
        yoyo: true,
        repeat: -1,
        repeatDelay: 900,
      });
    });
  }

  private addArena(): void {
    // Publiczność podskakuje na przemian w dwóch grupach.
    for (let group = 0; group < 2; group += 1) {
      const crowd = this.scene.add.graphics();
      ARENA_CROWD.forEach(([x, y, color], index) => {
        if (index % 2 !== group) return;
        crowd.fillStyle(0x3f2631, 1).fillRect(x - 3, y - 5, 6, 9);
        crowd.fillStyle(0xf5c896, 1).fillRect(x - 2, y - 4, 4, 4);
        crowd.fillStyle(color, 1).fillRect(x - 2, y, 4, 3);
      });
      this.root.add(crowd);
      this.scene.tweens.add({
        targets: crowd,
        y: -2,
        duration: 210,
        delay: group * 210,
        yoyo: true,
        repeat: -1,
        repeatDelay: 420,
      });
    }

    const { x, y } = ARENA_SAND;
    const sheet = TILE_SHEETS.dungeon.key;
    const fighters: Array<readonly [number, number, number]> = [
      [96, x - 14, 5],
      [109, x + 14, -5],
    ];
    for (const [frame, startX, step] of fighters) {
      const fighter = this.scene.add
        .image(startX, y, sheet, frame)
        .setOrigin(0.5, 1)
        .setFlipX(step < 0);
      this.root.add([this.shadow(startX, y), fighter]);
      this.scene.tweens.add({
        targets: fighter,
        x: startX + step,
        duration: 260,
        yoyo: true,
        repeat: -1,
        repeatDelay: 900,
        ease: 'Quad.easeIn',
      });
    }
  }

  private addMine(): void {
    const door = WORLD_DOORS['mine']!;
    const glow = this.scene.add.ellipse(door.x, door.y - 2, 38, 22, 0xffb050, 0.45);
    this.root.add(glow);
    this.scene.tweens.add({ targets: glow, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    // Wagonik z kruszcem wyjeżdża z szybu.
    const cart = this.scene.add.graphics();
    cart.fillStyle(0x3f2631, 1).fillRect(-8, -9, 16, 10);
    cart.fillStyle(0x8b94ad, 1).fillRect(-7, -5, 14, 5);
    cart.fillStyle(0xc3cbdc, 1).fillRect(-7, -5, 14, 1);
    cart.fillStyle(0xffd166, 1).fillRect(-6, -8, 4, 3).fillRect(1, -8, 5, 3);
    cart.fillStyle(0x78c8f0, 1).fillRect(-2, -9, 3, 4);
    cart.setPosition(door.x, door.y - 10);
    this.root.add(cart);
    this.scene.tweens.add({
      targets: cart,
      y: door.y - 1,
      duration: 1600,
      hold: 1400,
      repeatDelay: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    ORE_SPOTS.forEach(([x, y], index) => {
      const spark = this.scene.add.star(x + 1, y + 1, 4, 1, 4.5, 0xffffff).setScale(0);
      this.root.add(spark);
      this.scene.tweens.add({
        targets: spark,
        scale: 1,
        angle: 90,
        duration: 280,
        delay: index * 620,
        yoyo: true,
        repeat: -1,
        repeatDelay: 2600,
      });
    });
  }

  private addSmoke(x: number, y: number): void {
    for (let index = 0; index < 3; index += 1) {
      const puff = this.scene.add.rectangle(x, y, 4, 4, 0xf4f7ff).setAlpha(0);
      this.root.add(puff);
      this.scene.tweens.add({
        targets: puff,
        y: y - 20,
        x: x + 6,
        scale: 1.8,
        alpha: { from: 0.8, to: 0 },
        duration: 2700,
        delay: index * 900,
        repeat: -1,
      });
    }
  }

  private addClouds(): void {
    for (const [x, y, duration] of CLOUDS) {
      const cloud = this.scene.add.graphics();
      cloud.fillStyle(0x1d4a6e, 0.16).fillRect(4, 26, 34, 6);
      cloud.fillStyle(0xffffff, 0.92);
      cloud.fillRect(0, 6, 38, 6).fillRect(5, 2, 14, 5).fillRect(17, -1, 14, 8);
      cloud.fillStyle(0xc9dcf0, 0.92).fillRect(2, 11, 34, 2);
      cloud.setPosition(x, y);
      this.root.add(cloud);
      this.scene.tweens.add({
        targets: cloud,
        x: x + 70,
        duration,
        yoyo: true,
        repeat: -1,
      });
    }
  }
}
