import type Phaser from 'phaser';
import { TILE_SHEETS, TILE_SIZE } from '../systems/assets';
import type { Regular } from '../systems/bazaarData';
import { COUNTER_TOP } from '../systems/bazaarLayout';
import type { GameFrame } from '../systems/gameFrame';
import { ART_SCALE, PixelBuffer, hash2 } from '../systems/pixelBuffer';
import { ensureArtTexture } from './artTextures';
import { giftTexture, personTexture } from './bazaarTextures';

const TEXTURE = 'bazaar-backdrop';
/** Rysunek jest większy niż pole 320×180, żeby starczył na szeroki telefon i iPada. */
const ART_WIDTH = 480;
const ART_HEIGHT = 260;
const LEFT = (ART_WIDTH - 320) / 2;
const TOP = (ART_HEIGHT - 180) / 2;
const COUNTER_ROW = COUNTER_TOP / ART_SCALE;
const OUTLINE = 0x3f2631;
const CREAM = 0xfff6e4;
const SHEET_COLUMNS = 12;

/** Skala klienta przy ladzie i czekających w kolejce. */
const PERSON_SCALE = 8;
const QUEUE_SCALE = 4;
/** Czekuś ma większy rysunek niż klienci. */
const GUEST_SCALE = 5;
const PERSON_X = 270;
const QUEUE_X = [152, 92] as const;
const ENTER_MS = 320;

const HANGING_STEP = 36;

interface TilePlace {
  readonly tile: number;
  readonly x: number;
  readonly y: number;
}

/** Dom z kafelków: dach, ściana z oknami i drzwi. */
function houseTiles(x: number, y: number, red: boolean, width: number): TilePlace[] {
  const roof = red ? 52 : 48;
  const wall = red ? 72 : 76;
  const tiles: TilePlace[] = [];
  for (let column = 0; column < width; column += 1) {
    const side = column === 0 ? 0 : column === width - 1 ? 2 : 1;
    const left = x + column * TILE_SIZE;
    tiles.push({ tile: roof + side, x: left, y }, { tile: roof + 12 + side, x: left, y: y + 16 });
    const face = side === 0 ? wall : side === 2 ? wall + 3 : red ? 84 : 88;
    tiles.push({ tile: face, x: left, y: y + 32 });
  }
  tiles.push({ tile: red ? 85 : 89, x: x + TILE_SIZE * (width > 3 ? 2 : 1), y: y + 32 });
  return tiles;
}

const TILES: readonly TilePlace[] = [
  ...houseTiles(-68, 30, false, 3),
  { tile: 5, x: -14, y: 50 },
  { tile: 16, x: 2, y: 44 },
  { tile: 28, x: 14, y: 48 },
  ...houseTiles(28, 34, true, 4),
  { tile: 5, x: 94, y: 62 },
  ...houseTiles(112, 30, false, 3),
  { tile: 15, x: 164, y: 50 },
  { tile: 16, x: 176, y: 46 },
  ...houseTiles(196, 34, true, 3),
  { tile: 28, x: 248, y: 50 },
  ...houseTiles(264, 30, false, 3),
  { tile: 27, x: 314, y: 54 },
  ...houseTiles(334, 34, true, 3),
];

function paintFarStall(b: PixelBuffer, x: number, y: number, color: number): void {
  for (let stripe = 0; stripe < 7; stripe += 1) {
    const tone = stripe % 2 === 0 ? CREAM : color;
    b.rect(x + stripe * 6, y, 6, 9, tone);
    b.rect(x + stripe * 6 + 1, y + 9, 4, 2, tone);
  }
  b.rect(x - 1, y - 1, 44, 1, OUTLINE);
  b.rect(x + 1, y + 11, 2, 16, 0x7d492e);
  b.rect(x + 39, y + 11, 2, 16, 0x7d492e);
  b.rect(x - 1, y + 20, 44, 9, 0xbd6c4a);
  b.rect(x - 1, y + 29, 44, 1, OUTLINE);
  const goods = [0xe2443c, 0xffcb3d, 0x4fb559];
  for (let at = 0; at < 9; at += 1) b.rect(x + 2 + at * 4, y + 17, 3, 3, goods[at % 3]!);
}

/** Niebo, wzgórza i piasek placu; domy dokładają kafelki. */
function paintSquare(): PixelBuffer {
  const b = new PixelBuffer(ART_WIDTH, ART_HEIGHT);
  b.rect(0, 0, ART_WIDTH, TOP + 34, 0x8fd0ee);
  b.rect(0, TOP + 34, ART_WIDTH, 12, 0xa9dff2);
  b.rect(0, TOP + 46, ART_WIDTH, 20, 0xc9eef5);
  for (const [x, y] of [[-50, 36], [40, 33], [150, 30], [262, 36], [370, 32]] as const) {
    b.rect(LEFT + x, TOP + y, 26, 5, 0xf4fbff);
    b.rect(LEFT + x + 6, TOP + y - 4, 13, 4, 0xf4fbff);
    b.rect(LEFT + x, TOP + y + 5, 26, 2, 0xd5ecf6);
  }
  for (let x = 0; x < ART_WIDTH; x += 1) {
    const hill = Math.round(4 * Math.sin((x - LEFT) / 31) + 2 * Math.sin((x - LEFT) / 11));
    b.rect(x, TOP + 52 + hill, 1, 30, 0x6fbf6a);
  }
  b.rect(0, TOP + 66, ART_WIDTH, 16, 0x86c96b);
  b.rect(0, TOP + 80, ART_WIDTH, COUNTER_ROW - 80, 0xeaa56c);
  b.rect(0, TOP + 80, ART_WIDTH, 1, 0xc98450);
  for (let at = 0; at < 220; at += 1) {
    const x = Math.floor(hash2(at, 1, 61) * ART_WIDTH);
    const y = TOP + 82 + Math.floor(hash2(at, 2, 61) * (COUNTER_ROW - 84));
    b.rect(x, y, 2, 1, hash2(at, 3, 61) < 0.5 ? 0xd48f58 : 0xf4bd86);
  }
  return b;
}

/** Dalsze stragany stoją przed domami, ale za klientami. */
function paintFarStalls(): PixelBuffer {
  const b = new PixelBuffer(ART_WIDTH, ART_HEIGHT);
  for (const [x, color] of [[-56, 0xe2443c], [128, 0x4fb559], [232, 0x3f8fe0], [348, 0xffcb3d]] as const) {
    paintFarStall(b, LEFT + x, TOP + 66, color);
  }
  return b;
}

/** Bliższe rzeczy: lada, słupki i pasiasty daszek. */
function paintStall(): PixelBuffer {
  const b = new PixelBuffer(ART_WIDTH, ART_HEIGHT);
  const counter = TOP + COUNTER_ROW;
  b.rect(0, counter, ART_WIDTH, 1, OUTLINE);
  b.rect(0, counter + 1, ART_WIDTH, 4, 0xeaa56c);
  b.rect(0, counter + 5, ART_WIDTH, 9, 0xc98450);
  b.rect(0, counter + 14, ART_WIDTH, 1, OUTLINE);
  b.rect(0, counter + 15, ART_WIDTH, ART_HEIGHT, 0x8a5236);
  for (let x = 0; x < ART_WIDTH; x += 27) {
    b.rect(x, counter + 15, 1, ART_HEIGHT, 0x6a3b2a);
    b.rect(x + 1, counter + 15, 1, ART_HEIGHT, 0x9c6040);
  }
  for (let at = 0; at < 150; at += 1) {
    const x = Math.floor(hash2(at, 4, 62) * ART_WIDTH);
    if (at < 60) b.rect(x, counter + 6 + Math.floor(hash2(at, 5, 62) * 7), 8 + (at % 14), 1, 0xb87443);
    else b.rect(x, counter + 17 + Math.floor(hash2(at, 5, 62) * 90), 5 + (at % 9), 1, 0x7a462f);
  }
  for (const x of [6, 306]) {
    b.rect(LEFT + x - 1, TOP + 24, 10, COUNTER_ROW - 24, OUTLINE);
    b.rect(LEFT + x, TOP + 24, 8, COUNTER_ROW - 24, 0xbd6c4a);
    b.rect(LEFT + x + 1, TOP + 24, 2, COUNTER_ROW - 24, 0xeaa56c);
  }
  for (let x = 0; x < ART_WIDTH; x += TILE_SIZE) {
    const cream = (x / TILE_SIZE) % 2 === 1;
    const tone = cream ? CREAM : 0xe2443c;
    b.rect(x, 0, TILE_SIZE, TOP + 24, tone);
    b.rect(x + 1, TOP + 24, 14, 3, tone);
    b.rect(x + 3, TOP + 27, 10, 2, tone);
    b.rect(x, TOP + 20, TILE_SIZE, 2, cream ? 0xd9cdb8 : 0xa52a35);
  }
  return b;
}

/** Plac targowy widziany zza lady, a na nim klient, kolejka i prezenty (UI.md 5.11). */
export class BazaarBackdrop {
  private readonly square: Phaser.GameObjects.Image;
  private readonly stall: Phaser.GameObjects.Image;
  private readonly people: Phaser.GameObjects.Container;
  private readonly gifts: Phaser.GameObjects.Container;
  private shown = '';
  private idle: Phaser.Tweens.Tween | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    ensureArtTexture(scene, TEXTURE, paintSquare, (context) => {
      const sheet = scene.textures.get(TILE_SHEETS.town.key).getSourceImage() as CanvasImageSource;
      for (const { tile, x, y } of TILES) {
        context.drawImage(
          sheet,
          (tile % SHEET_COLUMNS) * TILE_SIZE,
          Math.floor(tile / SHEET_COLUMNS) * TILE_SIZE,
          TILE_SIZE,
          TILE_SIZE,
          LEFT + x,
          TOP + y,
          TILE_SIZE,
          TILE_SIZE,
        );
      }
      const farKey = ensureArtTexture(scene, `${TEXTURE}-far`, paintFarStalls);
      context.drawImage(scene.textures.get(farKey).getSourceImage() as CanvasImageSource, 0, 0);
    });
    ensureArtTexture(scene, `${TEXTURE}-stall`, paintStall);
    this.square = scene.add.image(0, 0, TEXTURE).setOrigin(0, 0).setScale(ART_SCALE);
    // Klienci stoją za ladą, więc rysujemy ich między placem a straganem.
    this.people = scene.add.container(0, 0);
    this.stall = scene.add.image(0, 0, `${TEXTURE}-stall`).setOrigin(0, 0).setScale(ART_SCALE);
    this.gifts = scene.add.container(0, 0);
  }

  layout(frame: GameFrame): void {
    const x = frame.x - LEFT * ART_SCALE;
    const y = frame.y - TOP * ART_SCALE;
    this.square.setPosition(x, y);
    this.stall.setPosition(x, y);
    this.people.setPosition(frame.x, frame.y);
    this.gifts.setPosition(frame.x, frame.y);
  }

  /** Klient przy ladzie i dwóch następnych; nowy podchodzi z kolejki. Gość to tekstura Czekusia (W-177). */
  showPeople(current: Regular | null, queue: readonly Regular[], guest: string | null = null): void {
    const waiting = queue.slice(0, QUEUE_X.length);
    const key = [guest ?? current?.id ?? '', ...waiting.map(({ id }) => id)].join('|');
    if (key === this.shown) return;
    this.shown = key;
    this.idle?.stop();
    this.idle = null;
    this.scene.tweens.killTweensOf(this.people.list);
    this.people.removeAll(true);
    waiting.forEach((person, index) => this.addPerson(personTexture(this.scene, person), QUEUE_X[index]!, QUEUE_SCALE, 344));
    const texture = guest ?? (current === null ? null : personTexture(this.scene, current));
    if (texture === null) return;
    const scale = guest === null ? PERSON_SCALE : GUEST_SCALE;
    const image = this.addPerson(texture, PERSON_X, scale, 344);
    image.setX(QUEUE_X[0]).setAlpha(0);
    this.scene.tweens.add({ targets: image, x: PERSON_X, alpha: 1, duration: ENTER_MS, ease: 'Quad.easeOut' });
    this.idle = this.scene.tweens.add({
      targets: image,
      scaleY: scale * 0.97,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private addPerson(texture: string, x: number, scale: number, footY: number): Phaser.GameObjects.Image {
    const image = this.scene.add
      .image(x, footY, texture)
      .setOrigin(0.5, 1)
      .setScale(scale);
    this.people.add(image);
    return image;
  }

  /** Prezenty stałych klientów: lampiony i proporczyki pod daszkiem, kwiaty na blacie. */
  showGifts(regulars: readonly Regular[]): void {
    this.gifts.removeAll(true);
    let hanging = 0;
    const pots = [40, 96, 864, 920];
    let pot = 0;
    for (const { gift } of regulars) {
      const flowers = gift.kind === 'flowers';
      const x = flowers ? pots[pot]! : 60 + hanging * HANGING_STEP;
      if (flowers) pot += 1;
      else hanging += 1;
      this.gifts.add(
        this.scene.add
          .image(x, flowers ? 382 : 80, giftTexture(this.scene, gift))
          .setOrigin(0.5, flowers ? 1 : 0)
          .setScale(flowers ? 2.5 : 2),
      );
    }
  }
}
