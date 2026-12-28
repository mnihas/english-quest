/**
 * Rysunki dziewięciu wielkich ryb (W-194) w tym samym rozmiarze co zwykłe ryby.
 * Czysty TypeScript bez Phasera; teksturę robi z nich `ui/harbourTextures.ts`.
 */

import { MIDDLE_Y, SpriteCanvas, paintEel, paintSwimmer, type FishLook } from './harbourArt';
import type { PixelBuffer } from './pixelBuffer';

const DARK = 0x14121f;
const WHITE = 0xffffff;
const RED = 0xe4572e;
const GOLD = 0xffd166;
const RAINBOW = [0xe4572e, 0xff9a3d, 0xffd166, 0x5fbf6a, 0x4f9be0, 0xa06fd0] as const;

const look = (width: number, height: number, body: number, belly: number, fin: number): FishLook => ({
  shape: 'plain',
  width,
  height,
  body,
  belly,
  fin,
});

function rect(c: SpriteCanvas, x: number, y: number, width: number, height: number, color: number): void {
  for (let dy = 0; dy < height; dy += 1) for (let dx = 0; dx < width; dx += 1) c.set(x + dx, y + dy, color);
}

/** Maluje pionowe pasy na tułowiu o podanych promieniach, bez wychodzenia poza niego. */
function stripes(
  c: SpriteCanvas,
  rx: number,
  ry: number,
  color: (column: number) => number | null,
): void {
  for (let x = -rx; x <= rx; x += 1) {
    const paint = color(x + rx);
    if (paint === null) continue;
    for (let y = -ry; y <= ry; y += 1) {
      if ((x / rx) ** 2 + (y / ry) ** 2 <= 1.02) c.set(19 + x, MIDDLE_Y + y, paint);
    }
  }
}

/** Tęczowe pasy, psie ucho, nos i język. */
function paintRainbow(c: SpriteCanvas): void {
  paintSwimmer(c, look(28, 12, 0xffffff, 0xffffff, 0xa06fd0));
  stripes(c, 12, 6, (column) => RAINBOW[Math.min(5, Math.floor(column / 4))]!);
  rect(c, 23, 5, 3, 6, 0x7c4427);
  rect(c, 22, 9, 3, 4, 0x7c4427);
  c.eye(27, 9);
  rect(c, 31, 10, 2, 2, DARK);
  rect(c, 28, 14, 2, 4, 0xff7a9c);
}

/** Żółty ołówek z różową gumką zamiast ogona. */
function paintPencil(c: SpriteCanvas): void {
  rect(c, 2, 7, 4, 9, 0xff9ec4);
  rect(c, 6, 7, 2, 9, 0xb9c2d0);
  rect(c, 8, 7, 17, 9, GOLD);
  rect(c, 8, 7, 17, 2, 0xffe6a0);
  rect(c, 8, 13, 17, 3, 0xe0a93a);
  for (let step = 0; step < 5; step += 1) rect(c, 25 + step, 7 + step, 1, 9 - step * 2, 0xf0d2a8);
  rect(c, 29, 10, 4, 3, DARK);
  for (let step = 0; step < 4; step += 1) rect(c, 13 + step, 3 + step, 5, 1, RED);
  rect(c, 14, 16, 5, 2, RED);
  c.eye(21, 10);
}

/** Okrągła ryba z lądami i oceanem. */
function paintGlobe(c: SpriteCanvas): void {
  for (let step = 0; step < 6; step += 1) {
    for (let y = -step; y <= step; y += 1) c.set(10 - step, MIDDLE_Y + y * 0.8, 0xc98a4e);
  }
  c.ellipse(19, MIDDLE_Y, 9, 9, 0x4f9be0, 0x3a7cc0);
  const land: ReadonlyArray<readonly [number, number, number, number]> = [
    [13, 5, 6, 4],
    [15, 9, 3, 4],
    [20, 13, 4, 5],
    [21, 4, 3, 2],
    [12, 14, 3, 2],
  ];
  for (const [x, y, width, height] of land) rect(c, x, y, width, height, 0x5fbf6a);
  rect(c, 22, 8, 4, 4, WHITE);
  rect(c, 24, 9, 2, 2, DARK);
  rect(c, 25, 14, 2, 1, DARK);
}

/** Węgorz schowany w długiej skarpetce w paski. */
function paintSock(c: SpriteCanvas): void {
  paintEel(c, look(0, 0, 0x6a9a5a, 0xc9d09a, 0x4a5634));
  for (let x = 2; x < 25; x += 1) {
    const middle = MIDDLE_Y + Math.sin(x * 0.42) * 4;
    const cuff = x > 21;
    for (let t = cuff ? -3 : -2; t <= (cuff ? 4 : 3); t += 1) {
      c.set(x, middle + t, cuff ? WHITE : Math.floor(x / 3) % 2 === 0 ? RED : GOLD);
    }
  }
}

/** Stalowa ryba w hełmie z czerwonym pióropuszem. */
function paintKnight(c: SpriteCanvas): void {
  paintSwimmer(c, look(27, 12, 0x8f9bb0, 0xd5dcea, 0x5a6a8a));
  for (let x = 9; x < 20; x += 3) {
    c.set(x, 9, 0x5a6478);
    c.set(x + 1, 12, 0x5a6478);
  }
  rect(c, 21, 5, 9, 12, 0xc3ccda);
  rect(c, 21, 5, 1, 12, 0x5a6478);
  rect(c, 24, 9, 7, 2, DARK);
  rect(c, 27, 9, 1, 1, WHITE);
  for (let x = 24; x < 30; x += 2) c.set(x, 13, 0x5a6478);
  rect(c, 19, 2, 7, 3, RED);
  rect(c, 16, 3, 4, 4, RED);
}

/** Niebieska ryba w masce i pelerynie. */
function paintSuper(c: SpriteCanvas): void {
  paintSwimmer(c, look(26, 11, 0x355c9a, 0x6f9fe0, GOLD));
  for (let x = 0; x < 16; x += 1) {
    rect(c, 6 + x, 3 + Math.round(Math.sin(x * 0.7)) + Math.floor((15 - x) / 6), 1, 5, RED);
  }
  rect(c, 24, 8, 6, 4, RED);
  c.eye(27, 9);
  rect(c, 16, 9, 5, 4, GOLD);
  rect(c, 17, 10, 3, 1, RED);
  rect(c, 18, 11, 1, 2, RED);
}

/** Kawałek pizzy: brzeg to grzbiet z ogonem, a szpic to pysk. */
function paintPizza(c: SpriteCanvas): void {
  for (let x = 0; x < 24; x += 1) {
    const half = Math.max(1, 9 - x * 0.36);
    for (let y = -half; y <= half; y += 1) c.set(8 + x, MIDDLE_Y + y, x < 4 ? 0xc98a4e : GOLD);
    if (x >= 4) c.set(8 + x, MIDDLE_Y + half, 0xe0a93a);
  }
  for (let step = 0; step < 5; step += 1) {
    for (let y = -step; y <= step; y += 1) c.set(7 - step, MIDDLE_Y + y, 0xc98a4e);
  }
  for (const [x, y] of [[14, 6], [15, 14], [20, 11]] as const) c.ellipse(x, y, 2, 2, 0xc0392b);
  c.set(18, 8, 0x5fbf6a);
  c.set(13, 11, 0x5fbf6a);
  c.set(22, 14, 0x5fbf6a);
  c.eye(25, 10);
}

/** Śpiąca ryba w piżamie i szlafmycy. */
function paintSleepy(c: SpriteCanvas): void {
  paintSwimmer(c, look(27, 12, 0xa9c8f0, 0xdbe8f8, 0x6f8fc0));
  stripes(c, 11.5, 6, (column) =>
    column > 15 ? null : Math.floor(column / 2) % 2 === 0 ? 0xf4f7ff : 0x6f9fe0,
  );
  rect(c, 25, 10, 4, 1, DARK);
  c.set(24, 9, DARK);
  rect(c, 20, 5, 9, 2, WHITE);
  rect(c, 20, 3, 7, 2, 0xa06fd0);
  rect(c, 17, 2, 6, 2, 0xa06fd0);
  rect(c, 15, 3, 3, 3, WHITE);
}

/** Pirat w chustce, z opaską na oku i złotym zębem. */
function paintPirate(c: SpriteCanvas): void {
  paintSwimmer(c, look(28, 12, 0x3f8f8a, 0xbfe0d0, 0x28605e));
  rect(c, 21, 5, 9, 3, RED);
  rect(c, 18, 6, 3, 2, RED);
  rect(c, 16, 8, 3, 1, RED);
  c.set(23, 6, WHITE);
  c.set(26, 6, WHITE);
  rect(c, 26, 9, 3, 3, DARK);
  c.set(24, 8, DARK);
  c.set(25, 8, DARK);
  rect(c, 27, 14, 3, 1, DARK);
  c.set(28, 15, GOLD);
}

const PAINTERS: Readonly<Record<string, (c: SpriteCanvas) => void>> = {
  rainbow: paintRainbow,
  pencil: paintPencil,
  globe: paintGlobe,
  sock: paintSock,
  knight: paintKnight,
  super: paintSuper,
  pizza: paintPizza,
  sleepy: paintSleepy,
  pirate: paintPirate,
};

export function hasLegendLook(id: string): boolean {
  return Object.hasOwn(PAINTERS, id);
}

/** Rysunek wielkiej ryby; `silhouette` maluje ją jednym kolorem. */
export function paintLegend(id: string, silhouette: number | null = null): PixelBuffer {
  const paint = PAINTERS[id];
  if (paint === undefined) throw new RangeError(`legendArt: nieznana ryba ${id}`);
  const canvas = new SpriteCanvas();
  paint(canvas);
  return canvas.toBuffer(silhouette);
}
