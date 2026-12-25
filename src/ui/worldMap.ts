import Phaser from 'phaser';
import { FORGE_ART, HERO_TEXTURE, TILE_SHEETS, TILE_SIZE } from '../systems/assets';
import { ART_SCALE } from '../systems/pixelBuffer';
import {
  ARENA_CROWD,
  ARENA_SAND,
  BAZAAR_STALLS,
  HARBOUR_PIER,
  ORE_SPOTS,
  WORLD_ANCHOR_Y,
  WORLD_DOORS,
  WORLD_GROUND_Y,
  WORLD_TILES,
  paintWorldTerrain,
} from '../systems/worldMapArt';
import { ensureArtTexture } from './artTextures';

const MAP_TEXTURE = 'world-map';
const SHEET_COLUMNS = 12;
const WALK_MS = 520;
/** Rybak na mapie: postać z paczki Tiny Dungeon. */
const FISHER_FRAME = 100;
/** Czekuś siedzi między Szkołą a kuźnią (W-167). */
const VISITOR_SPOT = { x: 274, y: WORLD_GROUND_Y - 1 };
const HERO_HOME = { x: 161, y: WORLD_GROUND_Y - 2 };

/** Litery „ABC” na tabliczce Szkoły. */
const ABC_PIXELS = ['.#..##...##', '#.#.#.#.#..', '###.##..#..', '#.#.#.#.#..', '#.#.##...##'];

/** Fale i chmury: miejsce startu w pikselach grafiki. */
const WAVES: ReadonlyArray<readonly [number, number]> = [
  [18, 70], [30, 150], [12, 200], [48, 30], [616, 60], [732, 118], [622, 206], [608, 24],
  [120, 24], [542, 26], [60, 226], [592, 226], [682, 84], [724, 170], [658, 190], [752, 60],
  [702, 222], [762, 200], [712, 30], [768, 140],
];
const CLOUDS: ReadonlyArray<readonly [number, number, number]> = [
  [20, 62, 46000],
  [210, 50, 60000],
  [542, 78, 52000],
  [662, 56, 56000],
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
    this.root.add(scene.add.image(286, 65, FORGE_ART.house.key).setOrigin(0, 0));
    this.addSmoke(339, 64);
    this.addSchool();
    this.addBazaar();
    this.addHarbour();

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

  /**
   * Wejścia do gier trafiają na środki ich pól (`cardCenters`), a miejsca na ich górę.
   * Na szerokim ekranie pola stoją rzadziej niż budynki, więc mapa zgadza się
   * najdokładniej z polem na środku ekranu, a przy przesuwaniu płynnie dopasowuje.
   */
  layout(
    gameIds: readonly string[],
    cardCenters: readonly number[],
    cardTop: number,
    screenCenter: number,
  ): void {
    const places = gameIds.flatMap((id, index) => {
      const door = WORLD_DOORS[id];
      const center = cardCenters[index];
      return door === undefined || center === undefined
        ? []
        : [{ center, offset: center - door.x * ART_SCALE }];
    });
    const next = places.findIndex(({ center }) => center >= screenCenter);
    const right = places[next === -1 ? places.length - 1 : next];
    if (right === undefined) return;
    const left = next > 0 ? places[next - 1]! : right;
    const span = right.center - left.center;
    const share = span > 0 ? (screenCenter - left.center) / span : 0;
    const offset = left.offset + (right.offset - left.offset) * share;
    this.root.setPosition(Math.round(offset), Math.round(cardTop - WORLD_ANCHOR_Y * ART_SCALE));
  }

  /** Miejsce Czekusia w pikselach ekranu; zmienia się z przesunięciem mapy. */
  visitorSpot(): { x: number; y: number } {
    return {
      x: this.root.x + VISITOR_SPOT.x * ART_SCALE,
      y: this.root.y + VISITOR_SPOT.y * ART_SCALE,
    };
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

  /** Tabliczka z literami nad drzwiami i dwoje uczniów przed Szkołą (W-155). */
  private addSchool(): void {
    const { x, y } = WORLD_DOORS['school']!;
    const board = this.scene.add.graphics();
    board.fillStyle(0x3f2631, 1).fillRect(x - 17, y - 32, 34, 15);
    board.fillStyle(0xb97a4a, 1).fillRect(x - 16, y - 31, 32, 13);
    board.fillStyle(0x1f6b4a, 1).fillRect(x - 15, y - 30, 30, 11);
    board.fillStyle(0xfff6e4, 1);
    ABC_PIXELS.forEach((row, dy) => {
      [...row].forEach((pixel, dx) => {
        if (pixel === '#') board.fillRect(x - 6 + dx, y - 27 + dy, 1, 1);
      });
    });
    this.root.add(board);

    const pupils: Array<readonly [number, number, number]> = [
      [99, x - 26, 0],
      [100, x + 26, 900],
    ];
    for (const [frame, pupilX, delay] of pupils) {
      const pupil = this.scene.add
        .image(pupilX, y + 3, TILE_SHEETS.dungeon.key, frame)
        .setOrigin(0.5, 1)
        .setFlipX(pupilX > x);
      this.root.add([this.shadow(pupilX, y + 3), pupil]);
      this.scene.tweens.add({
        targets: pupil,
        y: y - 1,
        duration: 220,
        delay,
        yoyo: true,
        repeat: -1,
        repeatDelay: 1700,
        ease: 'Quad.easeOut',
      });
    }
  }

  /** Klienci drepczą przy straganach (W-150). */
  private addBazaar(): void {
    const sheet = TILE_SHEETS.dungeon.key;
    const [x, y] = BAZAAR_STALLS[2]!;
    const shoppers: Array<readonly [number, number, number, number]> = [
      [99, x - 12, y + 6, 6],
      [112, x + 54, y + 4, -8],
      [98, x + 18, y - 20, 9],
    ];
    shoppers.forEach(([frame, startX, footY, step], index) => {
      const shopper = this.scene.add
        .image(startX, footY, sheet, frame)
        .setOrigin(0.5, 1)
        .setFlipX(step < 0);
      const shadow = this.shadow(startX, footY);
      this.root.add([shadow, shopper]);
      this.scene.tweens.add({
        targets: [shopper, shadow],
        x: startX + step,
        duration: 1100,
        delay: index * 700,
        hold: 900,
        yoyo: true,
        repeat: -1,
        repeatDelay: 1500,
        ease: 'Sine.easeInOut',
      });
    });
  }

  /** Rybak na końcu pomostu, żyłka i spławik na falach (W-144). */
  private addHarbour(): void {
    const x = HARBOUR_PIER.x + HARBOUR_PIER.width - 22;
    const y = HARBOUR_PIER.y + 2;
    const fisher = this.scene.add
      .image(x, y, TILE_SHEETS.dungeon.key, FISHER_FRAME)
      .setOrigin(0.5, 1);
    const rod = this.scene.add.graphics();
    rod.fillStyle(0x6a4028, 1);
    for (let step = 0; step < 14; step += 1) rod.fillRect(x + 6 + step, y - 8 - step, 2, 2);
    rod.fillStyle(0xf2eeff, 1).fillRect(x + 20, y - 21, 1, 42);
    const float = this.scene.add.graphics();
    float.fillStyle(0xffffff, 1).fillRect(x + 19, y + 20, 3, 2);
    float.fillStyle(0xe4572e, 1).fillRect(x + 19, y + 22, 3, 2);
    this.root.add([rod, fisher, float]);
    this.scene.tweens.add({
      targets: float,
      y: 2,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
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
