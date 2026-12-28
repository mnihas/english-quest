/**
 * Rysunki zgub Czekusia (W-196). Rzeczy, które są też na bazarze, mają ten sam
 * rysunek co towary; reszta jest tutaj. Czysty TypeScript bez Phasera.
 */

import {
  COLOR_TONES,
  GOOD_ART_SIZE,
  Pen,
  hasGoodArt,
  paintGood,
  type Tones,
} from './bazaarArt';
import type { VisitorFind } from './findsData';
import type { PixelBuffer } from './pixelBuffer';

const WHITE = 0xfff6e4;
const CREAM = 0xd9cdb8;
const DARK = 0x1a1220;
const RED = 0xe2443c;
const DEEP_RED = 0xa52a35;
const GOLD = 0xffd166;
const AMBER = 0xc98a2b;
const WOOD = 0xb8693f;
const DEEP_WOOD = 0x7d432c;
const SKIN = 0xf5c896;
const SKY = 0x8cc8ff;
const BLUE = 0x3f8fe0;
const GREEN = 0x4fb559;
const DEEP_GREEN = 0x2f7d46;
const SILVER = 0xaab6cc;
const STEEL = 0x6f7d98;
const PINK = 0xf58ab8;
const DEEP_PINK = 0xb8558a;
const SAND: Tones = [0xe8c27a, 0xb98d45, 0xffe6a8];

const OWN_ART: Readonly<Record<string, (p: Pen) => void>> = {
  frog: (p) => {
    p.ball(4.5, 4.5, 2, 2, COLOR_TONES.green)
      .ball(10.5, 4.5, 2, 2, COLOR_TONES.green)
      .ball(7.5, 9, 5.5, 4, COLOR_TONES.green)
      .rect(4, 4, 1, 2, DARK)
      .rect(10, 4, 1, 2, DARK)
      .rect(4, 10, 7, 1, DEEP_GREEN)
      .rect(2, 12, 3, 2, DEEP_GREEN)
      .rect(10, 12, 3, 2, DEEP_GREEN);
  },
  dinosaur: (p) => {
    p.rect(8, 2, 6, 4, GREEN)
      .rect(8, 2, 6, 1, 0x9be27f)
      .rect(11, 5, 3, 1, WHITE)
      .rect(8, 5, 3, 4, GREEN)
      .ball(6.5, 9.5, 4, 3, COLOR_TONES.green)
      .rect(1, 10, 3, 2, DEEP_GREEN)
      .rect(1, 8, 1, 2, DEEP_GREEN)
      .rect(4, 12, 2, 2, DEEP_GREEN)
      .rect(8, 12, 2, 2, DEEP_GREEN)
      .rect(11, 8, 2, 1, GREEN)
      .rect(4, 6, 1, 1, GOLD)
      .rect(6, 5, 1, 2, GOLD)
      .dot(10, 3, DARK);
  },
  board: (p) => {
    p.rect(1, 2, 14, 9, WOOD)
      .rect(2, 3, 12, 7, 0x2c5a48)
      .rect(3, 4, 6, 1, WHITE)
      .rect(3, 6, 8, 1, WHITE)
      .rect(3, 8, 4, 1, GOLD)
      .rect(3, 11, 1, 3, DEEP_WOOD)
      .rect(12, 11, 1, 3, DEEP_WOOD);
  },
  tape: (p) => {
    p.ball(7, 7, 5.5, 5.5, SAND)
      .ball(7, 7, 2.6, 2.6, [WHITE, CREAM, WHITE])
      .ball(7, 7, 1.4, 1.4, [DARK, DARK, DARK])
      .rect(7, 12, 7, 2, 0xffe6a8);
  },
  recorder: (p) => {
    for (let i = 0; i < 11; i += 1) {
      p.dot(2 + i, 12 - i, SAND[0]).dot(3 + i, 12 - i, SAND[1]).dot(2 + i, 11 - i, SAND[2]);
    }
    p.rect(12, 1, 2, 2, WOOD).dot(1, 13, WOOD).rect(1, 12, 2, 2, WOOD);
    for (const i of [2, 4, 6, 8]) p.dot(2 + i, 12 - i, DARK);
  },
  noticeboard: (p) => {
    p.rect(1, 2, 14, 12, DEEP_WOOD)
      .rect(2, 3, 12, 10, 0xd9a05e)
      .rect(3, 4, 4, 4, WHITE)
      .rect(9, 4, 4, 3, SKY)
      .rect(8, 9, 5, 3, 0xfff0a0)
      .rect(3, 10, 3, 2, PINK)
      .rect(4, 6, 2, 1, DARK)
      .rect(9, 10, 3, 1, DARK)
      .dot(5, 4, RED)
      .dot(11, 4, RED);
  },
  sock: (p) => {
    p.rect(6, 1, 6, 11, WHITE)
      .rect(3, 9, 6, 4, WHITE)
      .rect(6, 3, 6, 1, RED)
      .rect(6, 5, 6, 1, RED)
      .rect(6, 7, 6, 1, RED)
      .rect(2, 10, 3, 3, RED)
      .rect(3, 13, 7, 1, CREAM)
      .rect(11, 2, 1, 10, CREAM);
  },
  comb: (p) => {
    p.rect(1, 4, 14, 3, PINK).rect(1, 4, 14, 1, 0xffc4dc);
    for (let x = 1; x < 15; x += 2) p.rect(x, 7, 1, 5, DEEP_PINK);
  },
  remote: (p) => {
    p.rect(5, 1, 6, 13, 0x4a4660)
      .rect(5, 1, 1, 13, 0x6c667c)
      .rect(7, 2, 2, 2, RED)
      .rect(6, 5, 1, 1, WHITE)
      .rect(9, 5, 1, 1, WHITE)
      .rect(6, 7, 1, 1, WHITE)
      .rect(9, 7, 1, 1, WHITE)
      .rect(7, 9, 2, 3, SKY);
  },
  king: (p) => {
    p.rect(7, 1, 2, 4, GOLD)
      .rect(6, 2, 4, 1, GOLD)
      .rows(5, [[4, 8], [5, 6], [5, 6], [6, 4], [6, 4], [5, 6]], [WHITE, CREAM, 0xffffff])
      .rect(3, 11, 10, 3, WHITE)
      .rect(3, 13, 10, 1, CREAM);
  },
  family: (p) => {
    p.rect(1, 2, 14, 12, AMBER).rect(1, 2, 14, 1, GOLD).rect(2, 3, 12, 10, SKY);
    for (const [x, y, hair] of [[3, 6, DEEP_WOOD], [7, 8, RED], [10, 6, GOLD]] as const) {
      p.rect(x, y - 1, 3, 1, hair).rect(x, y, 3, 2, SKIN).rect(x, y + 2, 3, 11 - y, BLUE);
      p.dot(x, y, DARK).dot(x + 2, y, DARK);
    }
  },
  wig: (p) => {
    const hair: Tones = [0xe8722c, 0xa8481a, 0xffa860];
    p.ball(7.5, 6, 5.5, 4.5, hair)
      .rect(2, 6, 3, 8, hair[0])
      .rect(11, 6, 3, 8, hair[1])
      .rect(5, 7, 6, 1, hair[1])
      .rect(3, 8, 1, 5, hair[2])
      .rect(6, 3, 1, 3, hair[2])
      .rect(9, 3, 1, 3, hair[1]);
  },
  scarecrow: (p) => {
    p.rect(7, 9, 2, 5, DEEP_WOOD)
      .rect(1, 7, 14, 2, GOLD)
      .rect(4, 7, 8, 5, BLUE)
      .rect(6, 9, 2, 2, RED)
      .ball(7.5, 4.8, 2.6, 2.4, SAND)
      .rect(3, 3, 10, 1, DEEP_WOOD)
      .rect(5, 1, 6, 2, WOOD)
      .dot(6, 5, DARK)
      .dot(9, 5, DARK);
  },
  castle: (p) => {
    p.rect(1, 5, 4, 9, SAND[0])
      .rect(11, 5, 4, 9, SAND[1])
      .rect(5, 8, 6, 6, SAND[0])
      .rect(1, 4, 1, 1, SAND[2])
      .rect(4, 4, 1, 1, SAND[2])
      .rect(11, 4, 1, 1, SAND[2])
      .rect(14, 4, 1, 1, SAND[2])
      .rect(5, 7, 1, 1, SAND[2])
      .rect(7, 7, 2, 1, SAND[2])
      .rect(10, 7, 1, 1, SAND[2])
      .rect(7, 10, 2, 4, DARK)
      .rect(2, 7, 1, 2, DARK)
      .rect(12, 7, 1, 2, DARK)
      .rect(8, 2, 1, 5, DEEP_WOOD)
      .rect(9, 2, 3, 2, RED);
  },
  brain: (p) => {
    p.ball(7.5, 7, 6, 4.8, COLOR_TONES.pink)
      .rect(7, 2, 1, 9, DEEP_PINK)
      .rect(3, 5, 3, 1, DEEP_PINK)
      .rect(4, 8, 2, 1, DEEP_PINK)
      .rect(9, 4, 3, 1, DEEP_PINK)
      .rect(10, 7, 3, 1, DEEP_PINK)
      .rect(9, 9, 2, 1, DEEP_PINK)
      .rect(8, 11, 3, 3, DEEP_PINK);
  },
  stick: (p) => {
    for (let i = 0; i < 11; i += 1) p.dot(2 + i, 12 - i, WOOD).dot(3 + i, 12 - i, DEEP_WOOD);
    p.rect(9, 2, 1, 3, WOOD).rect(5, 6, 1, 3, WOOD).rect(4, 5, 1, 1, GREEN).rect(8, 1, 2, 1, GREEN);
  },
  paint: (p) => {
    p.rect(4, 2, 8, 1, STEEL)
      .rect(3, 3, 1, 3, STEEL)
      .rect(12, 3, 1, 3, STEEL)
      .rect(2, 5, 12, 9, SILVER)
      .rect(2, 5, 12, 2, GREEN)
      .rect(4, 7, 2, 4, GREEN)
      .rect(8, 7, 1, 2, GREEN)
      .rect(7, 9, 5, 3, WHITE)
      .rect(13, 7, 1, 7, STEEL);
  },
  skis: (p) => {
    p.rect(4, 2, 2, 12, RED)
      .rect(9, 2, 2, 12, RED)
      .rect(3, 1, 2, 2, RED)
      .rect(8, 1, 2, 2, RED)
      .rect(5, 3, 1, 11, DEEP_RED)
      .rect(10, 3, 1, 11, DEEP_RED)
      .rect(4, 7, 2, 2, DARK)
      .rect(9, 7, 2, 2, DARK)
      .rect(13, 3, 1, 11, STEEL)
      .rect(12, 12, 3, 1, STEEL);
  },
  skates: (p) => {
    p.rect(4, 2, 5, 6, WHITE)
      .rect(4, 7, 9, 3, WHITE)
      .rect(4, 2, 5, 1, SKY)
      .rect(8, 4, 2, 1, BLUE)
      .rect(8, 6, 2, 1, BLUE)
      .rect(4, 9, 9, 1, CREAM)
      .rect(5, 10, 1, 2, STEEL)
      .rect(11, 10, 1, 2, STEEL)
      .rect(3, 12, 12, 1, SILVER);
  },
  car: (p) => {
    p.rect(4, 3, 7, 4, RED)
      .rect(5, 4, 2, 3, SKY)
      .rect(8, 4, 2, 3, SKY)
      .rect(1, 7, 14, 4, RED)
      .rect(1, 7, 14, 1, 0xff8a75)
      .rect(13, 8, 2, 1, GOLD)
      .rect(1, 10, 14, 1, DEEP_RED)
      .ball(4, 11.5, 1.8, 1.8, [DARK, DARK, DARK])
      .ball(11, 11.5, 1.8, 1.8, [DARK, DARK, DARK])
      .dot(4, 11, SILVER)
      .dot(11, 11, SILVER);
  },
  piano: (p) => {
    p.rect(2, 1, 12, 8, DEEP_WOOD)
      .rect(2, 1, 12, 1, WOOD)
      .rect(4, 3, 8, 3, WOOD)
      .rect(1, 8, 14, 3, WHITE)
      .rect(1, 11, 14, 1, DEEP_WOOD)
      .rect(2, 12, 2, 2, DEEP_WOOD)
      .rect(12, 12, 2, 2, DEEP_WOOD);
    for (let x = 2; x < 14; x += 2) p.rect(x, 8, 1, 2, DARK);
  },
  toothbrush: (p) => {
    p.rect(1, 7, 14, 2, SKY)
      .rect(1, 8, 14, 1, BLUE)
      .rect(10, 4, 5, 3, WHITE)
      .rect(11, 4, 1, 3, CREAM)
      .rect(13, 4, 1, 3, CREAM)
      .rect(10, 3, 4, 1, 0x9be27f);
  },
  mobile: (p) => {
    p.rect(4, 1, 8, 13, 0x4a4660)
      .rect(5, 3, 6, 8, SKY)
      .rect(5, 3, 6, 2, WHITE)
      .rect(6, 6, 2, 2, GREEN)
      .rect(9, 6, 1, 2, RED)
      .rect(7, 12, 2, 1, WHITE);
  },
  tv: (p) => {
    p.rect(5, 1, 1, 2, STEEL)
      .rect(10, 1, 1, 2, STEEL)
      .rect(6, 3, 4, 1, STEEL)
      .rect(1, 4, 14, 9, DEEP_WOOD)
      .rect(2, 5, 9, 7, SKY)
      .rect(2, 9, 9, 3, GREEN)
      .rect(4, 6, 2, 2, GOLD)
      .rect(12, 6, 2, 1, GOLD)
      .rect(12, 8, 2, 1, SILVER)
      .rect(3, 13, 2, 1, DARK)
      .rect(11, 13, 2, 1, DARK);
  },
  suit: (p) => {
    p.ball(7.5, 4.5, 3.8, 3.4, [WHITE, CREAM, 0xffffff])
      .rect(5, 3, 5, 3, 0x2a5ba8)
      .rect(6, 3, 2, 1, SKY)
      .rect(4, 8, 7, 4, WHITE)
      .rect(2, 8, 2, 4, CREAM)
      .rect(11, 8, 2, 4, CREAM)
      .rect(4, 12, 3, 2, CREAM)
      .rect(8, 12, 3, 2, CREAM)
      .rect(6, 9, 3, 2, SILVER)
      .dot(6, 9, RED)
      .dot(8, 9, GREEN);
  },
  ticket: (p) => {
    p.rect(1, 4, 14, 8, GOLD)
      .rect(1, 11, 14, 1, AMBER)
      .rect(3, 6, 6, 1, DARK)
      .rect(3, 8, 5, 1, DARK)
      .rect(12, 6, 2, 3, RED);
    for (let y = 4; y < 12; y += 2) p.dot(10, y, AMBER);
  },
  wand: (p) => {
    for (let i = 0; i < 9; i += 1) p.dot(2 + i, 13 - i, DARK).dot(3 + i, 13 - i, 0x4a4660);
    p.rect(2, 12, 2, 2, WHITE)
      .rect(11, 2, 1, 5, GOLD)
      .rect(9, 4, 5, 1, GOLD)
      .rect(10, 3, 3, 3, 0xfff0a0)
      .dot(6, 3, SKY)
      .dot(13, 9, PINK);
  },
  stop: (p) => {
    p.rect(7, 10, 2, 4, STEEL)
      .rows(1, [[5, 6], [4, 8], [3, 10], [3, 10], [3, 10], [3, 10], [3, 10], [4, 8], [5, 6]], COLOR_TONES.red)
      .rect(5, 3, 1, 3, WHITE)
      .rect(7, 2, 1, 4, WHITE)
      .rect(9, 3, 1, 3, WHITE)
      .rect(5, 5, 5, 3, WHITE)
      .rect(11, 4, 1, 2, WHITE)
      .rect(10, 6, 1, 1, WHITE);
  },
  prize: (p) => {
    p.rect(4, 2, 8, 5, GOLD)
      .rect(5, 7, 6, 2, GOLD)
      .rect(2, 3, 2, 1, AMBER)
      .rect(2, 3, 1, 3, AMBER)
      .rect(12, 3, 2, 1, AMBER)
      .rect(13, 3, 1, 3, AMBER)
      .rect(5, 3, 1, 4, 0xfff0a0)
      .rect(10, 2, 2, 5, AMBER)
      .rect(7, 9, 2, 2, AMBER)
      .rect(4, 11, 8, 3, DEEP_WOOD)
      .rect(6, 12, 4, 1, GOLD);
  },
  busstop: (p) => {
    p.rect(3, 2, 2, 12, STEEL)
      .rect(2, 1, 7, 6, BLUE)
      .rect(3, 3, 5, 2, WHITE)
      .rect(4, 5, 1, 1, DARK)
      .rect(6, 5, 1, 1, DARK)
      .rect(7, 10, 7, 1, WOOD)
      .rect(7, 8, 7, 1, WOOD)
      .rect(8, 11, 1, 3, DEEP_WOOD)
      .rect(12, 11, 1, 3, DEEP_WOOD);
  },
  train: (p) => {
    p.rect(8, 2, 6, 9, RED)
      .rect(7, 1, 8, 1, DEEP_RED)
      .rect(10, 4, 3, 3, SKY)
      .rect(2, 6, 6, 5, GREEN)
      .rect(2, 6, 6, 1, 0x9be27f)
      .rect(3, 3, 2, 3, DARK)
      .rect(1, 11, 14, 1, DEEP_GREEN)
      .ball(3.5, 12.5, 1.5, 1.5, [STEEL, DARK, SILVER])
      .ball(7.5, 12.5, 1.5, 1.5, [STEEL, DARK, SILVER])
      .ball(11.5, 12.5, 1.5, 1.5, [STEEL, DARK, SILVER]);
  },
  treasure: (p) => {
    p.rows(2, [[3, 10], [2, 12], [1, 14]], [WOOD, DEEP_WOOD, 0xe6a56c])
      .rect(2, 5, 12, 2, GOLD)
      .rect(3, 5, 2, 1, 0xfff0a0)
      .rect(8, 5, 2, 1, 0xfff0a0)
      .rect(11, 5, 1, 1, RED)
      .rect(1, 7, 14, 7, WOOD)
      .rect(1, 13, 14, 1, DEEP_WOOD)
      .rect(3, 7, 1, 7, AMBER)
      .rect(12, 7, 1, 7, AMBER)
      .rect(6, 7, 4, 3, GOLD)
      .rect(7, 8, 2, 1, DARK);
  },
};

export function hasFindArt(art: string): boolean {
  return Object.hasOwn(OWN_ART, art) || hasGoodArt(art);
}

export function paintFind({ art, color }: VisitorFind): PixelBuffer {
  const paint = OWN_ART[art];
  if (paint === undefined) return paintGood(art, color);
  const pen = new Pen(GOOD_ART_SIZE, ...COLOR_TONES[color ?? 'red']);
  paint(pen);
  return pen.finish();
}
