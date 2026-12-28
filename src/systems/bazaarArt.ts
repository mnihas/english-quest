/**
 * Rysunki bazaru w pikselach (W-100): towary, prezenty, rozbudowa i herbata.
 * Czysty TypeScript bez Phasera; teksturę robi z nich `ui/bazaarTextures.ts`.
 */

import type { BazaarUpgradeId, GiftKind, GoodColor } from './bazaarData';
import { PixelBuffer } from './pixelBuffer';

export const GOOD_ART_SIZE = 16;
export const BAZAAR_GEAR_SIZE = 24;
const OUTLINE = 0x3f2631;
const WHITE = 0xfff6e4;
const DARK = 0x1a1220;
const WOOD = 0x8a5a36;
const GOLD = 0xffd166;
const SILVER = 0xaab6cc;

/** Odcienie koloru: zwykły, cień i światło. */
export type Tones = readonly [number, number, number];

export const COLOR_TONES: Readonly<Record<GoodColor, Tones>> = {
  red: [0xe2443c, 0xa52a35, 0xff8a75],
  blue: [0x3f8fe0, 0x2a5ba8, 0x8cc8ff],
  green: [0x4fb559, 0x2f7d46, 0x9be27f],
  yellow: [0xffcb3d, 0xd08a22, 0xfff0a0],
  purple: [0xa064d8, 0x6c3fa0, 0xd4a6ff],
  pink: [0xf58ab8, 0xb8558a, 0xffc4dc],
};
/** Rzeczy bez kolorów: tylko brąz i drewno, reszta ma własne barwy. */
const PLAIN_TONES: Tones = [0xb8693f, 0x7d432c, 0xe6a56c];

/** Pędzel z prostymi kształtami; na końcu dokłada obrys. */
export class Pen {
  private readonly pixels = new Map<number, number>();

  constructor(
    private readonly size: number,
    readonly main: number,
    readonly shade: number,
    readonly light: number,
  ) {}

  dot(x: number, y: number, color: number): this {
    // Skrajne piksele zostają na obrys.
    if (x > 0 && y > 0 && x < this.size - 1 && y < this.size - 1) this.pixels.set(y * this.size + x, color);
    return this;
  }

  rect(x: number, y: number, width: number, height: number, color: number): this {
    for (let py = y; py < y + height; py += 1) {
      for (let px = x; px < x + width; px += 1) this.dot(px, py, color);
    }
    return this;
  }

  /** Elipsa ze środkiem w podanym punkcie i światłem po lewej u góry. */
  ball(cx: number, cy: number, rx: number, ry: number, tones: Tones): this {
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y += 1) {
      for (let x = Math.ceil(cx - rx); x <= cx + rx; x += 1) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1.05) continue;
        const side = dx + dy;
        this.dot(x, y, side < -0.75 ? tones[2] : side > 0.6 ? tones[1] : tones[0]);
      }
    }
    return this;
  }

  /** Rzędy od `top`: [początek, szerokość], z cieniem po prawej i światłem po lewej. */
  rows(top: number, spans: ReadonlyArray<readonly [number, number]>, tones: Tones = this.tones): this {
    spans.forEach(([x, width], index) => {
      this.rect(x, top + index, width, 1, tones[0]);
      if (width > 2) this.dot(x + width - 1, top + index, tones[1]).dot(x, top + index, tones[2]);
    });
    return this;
  }

  get tones(): Tones {
    return [this.main, this.shade, this.light];
  }

  finish(): PixelBuffer {
    const { size } = this;
    const buffer = new PixelBuffer(size, size);
    for (const at of this.pixels.keys()) {
      const x = at % size;
      const y = Math.floor(at / size);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!this.pixels.has((y + dy) * size + x + dx)) buffer.set(x + dx, y + dy, OUTLINE);
      }
    }
    for (const [at, color] of this.pixels) buffer.set(at % size, Math.floor(at / size), color);
    return buffer;
  }
}

const RED: Tones = COLOR_TONES.red;
const GREEN: Tones = COLOR_TONES.green;
const YELLOW: Tones = COLOR_TONES.yellow;
const PURPLE: Tones = COLOR_TONES.purple;
const BROWN: Tones = PLAIN_TONES;
const METAL: Tones = [SILVER, 0x6f7d98, 0xe6eefa];

/** Zwierzak-zabawka: głowa z uszami, oczami i nosem. */
function face(p: Pen, ears: (p: Pen) => void): Pen {
  ears(p);
  return p.ball(7.5, 9, 5.5, 4.6, p.tones).dot(5, 8, DARK).dot(10, 8, DARK).rect(7, 10, 2, 1, DARK);
}

const GOODS: Readonly<Record<string, (p: Pen) => void>> = {
  dog: (p) => {
    face(p, () => undefined)
      .rect(1, 5, 3, 6, p.shade)
      .rect(12, 5, 3, 6, p.shade)
      .rect(6, 9, 4, 3, WHITE)
      .rect(7, 9, 2, 1, DARK)
      .rect(7, 12, 2, 1, 0xe2443c);
  },
  cat: (p) => {
    face(p, () => {
      p.rect(2, 2, 1, 4, p.main).rect(3, 3, 2, 3, p.main).rect(12, 2, 1, 4, p.main).rect(10, 3, 2, 3, p.main);
    });
    p.rect(1, 10, 3, 1, WHITE).rect(11, 10, 3, 1, WHITE).rect(7, 10, 2, 1, 0xffb3c0);
  },
  bird: (p) => {
    p.ball(6, 9, 4.6, 4, p.tones)
      .ball(9, 5.5, 3, 3, p.tones)
      .rect(12, 5, 2, 2, 0xff9a3d)
      .rect(4, 8, 4, 3, p.shade)
      .rect(1, 6, 2, 3, p.shade)
      .dot(10, 5, DARK)
      .rect(5, 13, 1, 2, 0xff9a3d)
      .rect(8, 13, 1, 2, 0xff9a3d);
  },
  fish: (p) => {
    p.ball(8.5, 8, 5, 3.6, p.tones)
      .rect(1, 5, 2, 7, p.shade)
      .rect(3, 7, 2, 3, p.shade)
      .rect(7, 3, 3, 2, p.shade)
      .rect(8, 6, 1, 4, p.light)
      .dot(11, 7, DARK);
  },
  mouse: (p) => {
    p.ball(3.5, 5, 2.5, 2.5, [p.shade, p.shade, p.main])
      .ball(11.5, 5, 2.5, 2.5, [p.shade, p.shade, p.main])
      .rect(3, 5, 2, 1, 0xffc4dc)
      .rect(11, 5, 2, 1, 0xffc4dc)
      .ball(7.5, 9.5, 4.5, 3.5, p.tones)
      .dot(6, 8, DARK)
      .dot(10, 8, DARK)
      .rect(7, 11, 2, 1, 0xffc4dc)
      .rect(12, 12, 2, 1, p.shade)
      .rect(14, 9, 1, 4, p.shade);
  },
  rabbit: (p) => {
    face(p, () => {
      p.rect(4, 1, 2, 6, p.main).rect(9, 1, 2, 6, p.main).rect(5, 2, 1, 4, 0xffc4dc).rect(9, 2, 1, 4, 0xffc4dc);
    });
    p.rect(7, 11, 2, 2, WHITE);
  },
  snake: (p) => {
    p.rect(2, 11, 11, 3, p.main)
      .rect(2, 13, 11, 1, p.shade)
      .rect(11, 8, 3, 4, p.main)
      .rect(4, 7, 9, 2, p.main)
      .rect(3, 4, 3, 5, p.main)
      .rect(3, 2, 6, 3, p.main)
      .rect(3, 2, 6, 1, p.light)
      .rect(5, 11, 2, 2, p.light)
      .rect(9, 11, 2, 2, p.light)
      .dot(7, 3, DARK)
      .rect(9, 4, 3, 1, 0xff5a5a);
  },
  box: (p) => {
    p.rect(2, 4, 12, 10, p.main)
      .rect(2, 4, 12, 3, p.light)
      .rect(2, 12, 12, 2, p.shade)
      .rect(7, 4, 2, 10, WHITE);
  },
  magazine: (p) => {
    p.rect(3, 1, 10, 13, p.main)
      .rect(4, 2, 8, 3, WHITE)
      .rect(5, 3, 6, 1, DARK)
      .ball(7.5, 8, 2, 2, [0xf5c896, 0xd89a68, 0xffe0c0])
      .rect(5, 11, 6, 2, p.light);
  },
  house: (p) => {
    p.rows(2, [[7, 2], [6, 4], [5, 6], [4, 8], [3, 10], [2, 12]])
      .rect(3, 8, 10, 6, WHITE)
      .rect(7, 10, 3, 4, WOOD)
      .rect(4, 9, 2, 2, 0x8cc8ff)
      .rect(11, 9, 1, 2, 0x8cc8ff);
  },
  pencil: (p) => {
    for (let i = 0; i < 9; i += 1) {
      p.dot(4 + i, 11 - i, p.main).dot(5 + i, 11 - i, p.shade).dot(4 + i, 10 - i, p.light);
    }
    p.rect(12, 2, 2, 2, 0xf58ab8).rect(2, 11, 3, 3, 0xf5c896).rect(2, 13, 1, 1, DARK).dot(2, 12, DARK);
  },
  rubber: (p) => {
    p.rect(2, 6, 12, 6, p.main).rect(2, 6, 12, 1, p.light).rect(2, 11, 12, 1, p.shade).rect(2, 6, 5, 6, WHITE);
  },
  ruler: (p) => {
    p.rect(1, 6, 14, 5, p.main).rect(1, 10, 14, 1, p.shade);
    for (let x = 2; x < 14; x += 2) p.rect(x, 6, 1, x % 4 === 2 ? 3 : 2, DARK);
  },
  book: (p) => {
    p.rect(2, 2, 11, 12, p.main)
      .rect(2, 2, 2, 12, p.shade)
      .rect(4, 12, 9, 1, WHITE)
      .rect(6, 4, 5, 4, GOLD)
      .rect(7, 5, 3, 2, p.main);
  },
  schoolbag: (p) => {
    p.rect(6, 1, 4, 1, p.shade)
      .rect(3, 3, 10, 11, p.main)
      .rect(3, 3, 10, 5, p.light)
      .rect(3, 7, 10, 1, p.shade)
      .rect(5, 10, 6, 3, p.shade)
      .rect(5, 6, 1, 3, GOLD)
      .rect(10, 6, 1, 3, GOLD)
      .rect(1, 8, 2, 5, p.shade)
      .rect(13, 8, 2, 5, p.shade);
  },
  chair: (p) => {
    p.rect(3, 1, 2, 13, p.main)
      .rect(5, 2, 1, 5, p.light)
      .rect(3, 8, 10, 2, p.main)
      .rect(3, 9, 10, 1, p.shade)
      .rect(11, 10, 2, 4, p.shade)
      .rect(3, 2, 4, 5, p.main)
      .rect(4, 3, 1, 3, p.light);
  },
  crayon: (p) => {
    p.rows(2, [[7, 2], [6, 4], [6, 4]])
      .rect(5, 5, 6, 9, p.main)
      .rect(5, 6, 6, 1, DARK)
      .rect(5, 12, 6, 1, DARK)
      .rect(10, 5, 1, 9, p.shade)
      .rect(6, 8, 3, 3, p.light);
  },
  'glue-stick': (p) => {
    p.rect(6, 1, 4, 4, WHITE)
      .rect(5, 4, 6, 10, 0xffcb3d)
      .rect(5, 7, 6, 4, 0xe2443c)
      .rect(10, 4, 1, 10, 0xd08a22)
      .rect(5, 13, 6, 1, 0x2a5ba8);
  },
  'lunch-box': (p) => {
    p.rect(5, 3, 6, 1, p.shade)
      .rect(5, 3, 1, 3, p.shade)
      .rect(10, 3, 1, 3, p.shade)
      .rect(1, 6, 14, 8, p.main)
      .rect(1, 6, 14, 2, p.light)
      .rect(1, 13, 14, 1, p.shade)
      .rect(7, 8, 2, 2, GOLD)
      .ball(4, 11, 1.4, 1.4, RED);
  },
  sharpener: (p) => {
    p.rect(3, 5, 10, 8, p.main)
      .rect(3, 5, 10, 1, p.light)
      .rect(3, 12, 10, 1, p.shade)
      .rect(5, 7, 7, 3, 0xe6eefa)
      .rect(8, 8, 1, 1, DARK)
      .rect(1, 7, 2, 3, DARK);
  },
  cap: (p) => {
    p.rows(4, [[6, 5], [4, 8], [3, 10], [2, 11], [2, 11]])
      .rect(7, 3, 2, 1, p.shade)
      .rect(8, 9, 7, 2, p.shade)
      .rect(2, 9, 6, 1, p.main);
  },
  hat: (p) => {
    p.rows(3, [[5, 6], [4, 8], [4, 8], [4, 8]])
      .rect(4, 7, 8, 2, DARK)
      .rect(1, 9, 14, 2, p.main)
      .rect(2, 11, 12, 1, p.shade)
      .rect(1, 9, 5, 1, p.light);
  },
  tshirt: (p) => {
    p.rect(4, 2, 8, 12, p.main)
      .rect(1, 3, 14, 3, p.main)
      .rect(1, 6, 2, 1, p.shade)
      .rect(13, 6, 2, 1, p.shade)
      .rect(11, 6, 1, 8, p.shade)
      .rect(4, 6, 1, 7, p.light)
      .rect(6, 2, 4, 1, WHITE);
  },
  jacket: (p) => {
    p.rect(3, 2, 10, 12, p.main)
      .rect(1, 4, 2, 9, p.main)
      .rect(13, 4, 2, 9, p.shade)
      .rect(6, 1, 4, 3, p.light)
      .rect(7, 3, 1, 11, WHITE)
      .rect(4, 10, 2, 2, p.shade)
      .rect(10, 10, 2, 2, p.shade)
      .rect(1, 12, 2, 1, WHITE)
      .rect(13, 12, 2, 1, WHITE);
  },
  trousers: (p) => {
    p.rect(3, 1, 10, 3, p.main)
      .rect(3, 1, 10, 1, WOOD)
      .rect(7, 1, 2, 1, GOLD)
      .rect(3, 4, 4, 10, p.main)
      .rect(9, 4, 4, 10, p.main)
      .rect(6, 4, 1, 10, p.shade)
      .rect(12, 4, 1, 10, p.shade)
      .rect(3, 4, 1, 9, p.light)
      .rect(7, 3, 2, 2, p.shade);
  },
  skirt: (p) => {
    p.rect(5, 2, 6, 2, WHITE).rows(4, [[5, 6], [4, 8], [4, 8], [3, 10], [3, 10], [2, 12], [2, 12], [1, 14], [1, 14]]);
    for (const x of [5, 8, 11]) p.rect(x, 6, 1, 7, p.shade);
  },
  scarf: (p) => {
    p.rect(3, 2, 10, 4, p.main)
      .rect(3, 2, 10, 1, p.light)
      .rect(6, 3, 4, 1, p.shade)
      .rect(8, 6, 4, 8, p.main)
      .rect(8, 8, 4, 1, WHITE)
      .rect(8, 11, 4, 1, WHITE)
      .rect(4, 6, 3, 5, p.shade)
      .rect(8, 13, 1, 1, WHITE)
      .rect(10, 13, 1, 1, WHITE);
  },
  gloves: (p) => {
    p.rect(3, 5, 7, 6, p.main)
      .rect(3, 1, 1, 5, p.light)
      .rect(5, 1, 1, 5, p.main)
      .rect(7, 1, 1, 5, p.main)
      .rect(9, 2, 1, 5, p.shade)
      .rect(11, 6, 2, 2, p.main)
      .rect(10, 8, 2, 2, p.shade)
      .rect(3, 11, 7, 3, WHITE);
  },
  socks: (p) => {
    p.rect(8, 1, 4, 2, WHITE)
      .rect(8, 3, 4, 8, p.shade)
      .rect(6, 10, 6, 3, p.shade)
      .rect(3, 2, 4, 2, WHITE)
      .rect(3, 4, 4, 8, p.main)
      .rect(1, 11, 6, 3, p.main)
      .rect(3, 4, 1, 7, p.light);
  },
  shoes: (p) => {
    p.rect(7, 3, 4, 4, p.shade)
      .rect(7, 6, 8, 3, p.shade)
      .rect(1, 7, 4, 4, p.main)
      .rect(1, 10, 9, 3, p.main)
      .rect(1, 7, 1, 5, p.light)
      .rect(1, 13, 10, 1, WHITE)
      .rect(11, 9, 4, 1, WHITE)
      .rect(5, 10, 2, 1, WHITE);
  },
  ball: (p) => {
    p.ball(7.5, 7.5, 6, 6, p.tones);
    for (let y = 1; y < 15; y += 1) {
      for (let x = 1; x < 15; x += 1) {
        const inside = Math.hypot(x - 7.5, y - 7.5) <= 6.1;
        if (inside && x > 7 !== y > 7) p.dot(x, y, WHITE);
      }
    }
  },
  bag: (p) => {
    p.rect(5, 1, 6, 1, p.shade)
      .rect(4, 2, 1, 4, p.shade)
      .rect(11, 2, 1, 4, p.shade)
      .rect(2, 6, 12, 8, p.main)
      .rect(2, 6, 12, 1, p.light)
      .rect(2, 9, 12, 1, p.shade)
      .rect(2, 13, 12, 1, p.shade)
      .rect(7, 8, 2, 3, GOLD);
  },
  umbrella: (p) => {
    p.rows(2, [[6, 4], [4, 8], [2, 12], [1, 14], [1, 14]])
      .rect(7, 1, 1, 1, WOOD)
      .rect(5, 4, 1, 3, p.shade)
      .rect(10, 4, 1, 3, p.shade)
      .rect(7, 7, 1, 7, WOOD)
      .rect(8, 13, 2, 1, WOOD)
      .rect(10, 12, 1, 1, WOOD);
  },
  watch: (p) => {
    p.rect(6, 1, 4, 13, p.main)
      .rect(9, 1, 1, 13, p.shade)
      .ball(7.5, 7.5, 4.6, 4.6, YELLOW)
      .ball(7.5, 7.5, 3.4, 3.4, [WHITE, WHITE, WHITE])
      .rect(7, 5, 1, 3, DARK)
      .rect(8, 7, 2, 1, DARK);
  },
  key: (p) => {
    p.ball(4.5, 7.5, 3.6, 3.6, YELLOW).rect(8, 7, 7, 2, GOLD).rect(11, 9, 1, 2, 0xd08a22).rect(13, 9, 2, 2, 0xd08a22);
    p.rect(4, 7, 2, 2, OUTLINE);
  },
  camera: (p) => {
    p.rect(5, 3, 5, 2, p.shade)
      .rect(1, 5, 14, 9, p.main)
      .rect(1, 5, 14, 2, p.light)
      .ball(7.5, 9.5, 3.4, 3.4, METAL)
      .ball(7.5, 9.5, 1.6, 1.6, [0x2a5ba8, 0x1d3a70, 0x8cc8ff])
      .rect(12, 6, 2, 1, WHITE);
  },
  headphones: (p) => {
    p.rect(4, 1, 8, 2, p.main)
      .rect(2, 3, 2, 5, p.main)
      .rect(12, 3, 2, 5, p.main)
      .rect(3, 2, 2, 2, p.main)
      .rect(11, 2, 2, 2, p.main)
      .rect(1, 8, 4, 6, p.shade)
      .rect(11, 8, 4, 6, p.shade)
      .rect(4, 8, 1, 6, WHITE)
      .rect(11, 8, 1, 6, WHITE);
  },
  skateboard: (p) => {
    p.rect(2, 7, 12, 2, p.main)
      .rect(1, 5, 2, 3, p.main)
      .rect(13, 5, 2, 3, p.shade)
      .rect(3, 7, 10, 1, p.light)
      .ball(4.5, 11, 1.6, 1.6, METAL)
      .ball(11.5, 11, 1.6, 1.6, METAL);
  },
  crown: (p) => {
    p.rect(2, 8, 12, 5, GOLD)
      .rect(2, 4, 2, 5, GOLD)
      .rect(7, 3, 2, 6, GOLD)
      .rect(12, 4, 2, 5, GOLD)
      .rect(4, 7, 8, 2, GOLD)
      .rect(2, 12, 12, 1, 0xc98a2b)
      .rect(4, 10, 2, 1, 0xe2443c)
      .rect(7, 10, 2, 1, 0x3f8fe0)
      .rect(10, 10, 2, 1, 0x4fb559);
  },
  surfboard: (p) => {
    p.rows(1, [[7, 2], [6, 4], [5, 6], [5, 6], [5, 6], [5, 6], [5, 6], [5, 6], [5, 6], [5, 6], [5, 6], [6, 4], [6, 4], [7, 2]])
      .rect(7, 2, 2, 12, WHITE)
      .rect(5, 6, 6, 1, p.shade);
  },
  pizza: (p) => {
    p.ball(7.5, 7.5, 6.4, 6.4, [0xd9934a, 0xa8642c, 0xf0b870])
      .ball(7.5, 7.5, 5, 5, [0xffd166, 0xf0b23d, 0xffe6a0])
      .ball(5, 6, 1.2, 1.2, RED)
      .ball(10, 6, 1.2, 1.2, RED)
      .ball(7.5, 10, 1.2, 1.2, RED)
      .dot(8, 4, 0x2f7d46)
      .dot(4, 9, 0x2f7d46)
      .dot(11, 9, 0x2f7d46);
  },
  bread: (p) => {
    p.ball(7.5, 8.5, 6.4, 4.2, [0xc9803f, 0x8f5226, 0xeeb878]);
    for (const x of [4, 7, 10]) p.rect(x, 6, 1, 3, 0xffe0b0).rect(x + 1, 5, 1, 2, 0xffe0b0);
  },
  cheese: (p) => {
    p.rows(4, [[10, 3], [7, 7], [4, 10], [1, 13]], YELLOW)
      .rect(1, 8, 13, 5, 0xffcb3d)
      .rect(1, 12, 13, 1, 0xd08a22)
      .rect(3, 9, 2, 2, 0xd08a22)
      .rect(8, 10, 2, 2, 0xd08a22)
      .rect(11, 8, 2, 1, 0xd08a22);
  },
  cake: (p) => {
    p.rect(2, 7, 12, 7, 0xf5c896)
      .rect(2, 7, 12, 3, 0xf58ab8)
      .rect(3, 10, 2, 1, 0xf58ab8)
      .rect(8, 10, 2, 1, 0xf58ab8)
      .rect(2, 12, 12, 1, 0xb8693f)
      .rect(4, 4, 1, 3, 0x8cc8ff)
      .rect(7, 4, 1, 3, WHITE)
      .rect(10, 4, 1, 3, 0x9be27f)
      .dot(4, 3, GOLD)
      .dot(7, 3, GOLD)
      .dot(10, 3, GOLD);
  },
  'ice-cream': (p) => {
    p.rows(9, [[5, 6], [5, 6], [6, 4], [6, 4], [7, 2]], [0xd9934a, 0xa8642c, 0xf0b870])
      .ball(5.5, 6.5, 2.8, 2.6, [0xf58ab8, 0xb8558a, 0xffc4dc])
      .ball(9.5, 6.5, 2.8, 2.6, [0xfff0c8, 0xe0c890, 0xffffff])
      .ball(7.5, 3.6, 2.6, 2.4, BROWN);
  },
  strawberry: (p) => {
    p.rows(4, [[3, 10], [2, 12], [2, 12], [3, 10], [3, 10], [4, 8], [5, 6], [6, 4], [7, 2]], RED)
      .rect(5, 2, 6, 2, 0x4fb559)
      .rect(7, 1, 2, 2, 0x2f7d46)
      .rect(4, 4, 2, 1, 0x4fb559)
      .rect(10, 4, 2, 1, 0x4fb559);
    for (const [x, y] of [[5, 6], [8, 6], [11, 6], [6, 8], [9, 8], [7, 10]] as const) p.dot(x, y, 0xffe6a0);
  },
  lemon: (p) => {
    p.ball(7.5, 8, 5, 4, YELLOW).rect(1, 7, 2, 2, 0xffcb3d).rect(13, 7, 2, 2, 0xd08a22).rect(8, 2, 3, 2, 0x4fb559);
  },
  grapes: (p) => {
    p.rect(7, 1, 1, 3, WOOD).rect(8, 2, 4, 2, 0x4fb559);
    for (const [x, y] of [[4, 6], [7.5, 6], [11, 6], [5.5, 9], [9.5, 9], [7.5, 12]] as const) p.ball(x, y, 1.9, 1.9, PURPLE);
  },
  pineapple: (p) => {
    p.ball(7.5, 10, 3.8, 4.2, YELLOW).rect(7, 1, 2, 5, 0x4fb559).rect(4, 2, 2, 3, 0x2f7d46).rect(10, 2, 2, 3, 0x2f7d46).rect(5, 4, 6, 2, 0x4fb559);
    for (const [x, y] of [[6, 8], [9, 8], [5, 10], [8, 10], [10, 10], [6, 12], [9, 12]] as const) p.dot(x, y, 0xa8642c);
  },
  tomato: (p) => {
    p.ball(7.5, 9, 5.6, 4.8, RED).rect(5, 4, 5, 1, 0x4fb559).rect(7, 2, 1, 3, 0x2f7d46).dot(5, 5, 0x4fb559).dot(9, 5, 0x4fb559);
  },
  carrot: (p) => {
    p.rows(5, [[5, 6], [5, 6], [5, 6], [6, 4], [6, 4], [6, 4], [6, 4], [7, 2], [7, 2]], [0xff8a2a, 0xc85a18, 0xffb870])
      .rect(7, 1, 2, 4, 0x4fb559)
      .rect(4, 2, 2, 2, 0x2f7d46)
      .rect(10, 2, 2, 2, 0x2f7d46)
      .rect(5, 3, 6, 2, 0x4fb559)
      .rect(5, 7, 3, 1, 0xc85a18)
      .rect(8, 9, 2, 1, 0xc85a18);
  },
  mushroom: (p) => {
    p.rows(2, [[5, 6], [3, 10], [2, 12], [1, 14], [1, 14], [1, 14]], RED)
      .rect(6, 8, 4, 6, WHITE)
      .rect(9, 8, 1, 6, 0xd9cdb8)
      .rect(4, 4, 2, 2, WHITE)
      .rect(8, 3, 2, 2, WHITE)
      .rect(11, 5, 2, 2, WHITE);
  },
  tent: (p) => {
    p.rows(3, [[7, 2], [6, 4], [6, 4], [5, 6], [4, 8], [4, 8], [3, 10], [2, 12], [2, 12], [1, 14], [1, 14]])
      .rows(7, [[7, 2], [7, 2], [6, 4], [6, 4], [6, 4], [5, 6], [5, 6]], [DARK, DARK, DARK])
      .rect(7, 1, 1, 2, WOOD);
  },
  rocket: (p) => {
    p.rows(1, [[7, 2], [6, 4], [6, 4]], p.tones)
      .rect(5, 4, 6, 7, WHITE)
      .rect(10, 4, 1, 7, 0xd9cdb8)
      .ball(7.5, 6.5, 1.5, 1.5, [0x3f8fe0, 0x2a5ba8, 0x8cc8ff])
      .rect(2, 8, 3, 4, p.main)
      .rect(11, 8, 3, 4, p.shade)
      .rect(6, 11, 4, 1, p.shade)
      .rect(6, 12, 4, 2, 0xff9a3d)
      .rect(7, 13, 2, 1, GOLD);
  },
};

export function hasGoodArt(id: string): boolean {
  return Object.hasOwn(GOODS, id);
}

/** Towar w podanym kolorze (null = zwykłe barwy). */
export function paintGood(id: string, color: GoodColor | null): PixelBuffer {
  const paint = GOODS[id];
  if (paint === undefined) throw new RangeError(`bazaarArt: nieznany towar ${id}`);
  const pen = new Pen(GOOD_ART_SIZE, ...(color === null ? PLAIN_TONES : COLOR_TONES[color]));
  paint(pen);
  return pen.finish();
}

/** Prezent od stałego klienta: lampion, kwiaty albo proporczyk. */
export function paintGift(kind: GiftKind, color: GoodColor): PixelBuffer {
  const p = new Pen(GOOD_ART_SIZE, ...COLOR_TONES[color]);
  if (kind === 'lantern') {
    p.rect(7, 1, 2, 2, WOOD)
      .rect(5, 3, 6, 1, GOLD)
      .rect(3, 4, 10, 7, p.main)
      .rect(3, 4, 2, 7, p.light)
      .rect(11, 4, 2, 7, p.shade)
      .rect(7, 5, 2, 5, 0xfff0a0)
      .rect(5, 11, 6, 1, GOLD)
      .rect(7, 12, 1, 3, p.shade);
  } else if (kind === 'flowers') {
    p.rect(4, 9, 8, 2, 0xc9803f).rect(5, 11, 6, 3, 0x8f5226).rect(4, 6, 8, 3, GREEN[1]);
    for (const [x, y] of [[4, 5], [8, 3], [11, 5]] as const) {
      p.ball(x, y, 1.6, 1.6, p.tones).dot(x, y, GOLD);
    }
  } else {
    p.rect(2, 1, 12, 1, WOOD).rows(2, [[3, 10], [3, 10], [3, 10], [4, 8], [4, 8], [5, 6], [5, 6], [6, 4], [6, 4], [7, 2]]);
    p.rect(7, 4, 2, 3, GOLD);
  }
  return p.finish();
}

const AWNING_COLORS = [0xe2443c, 0x3f8fe0, 0x4fb559, 0xffcb3d] as const;

/** Rysunek ulepszenia; wyższy poziom wygląda okazalej. */
export function paintBazaarGear(id: BazaarUpgradeId, level: number): PixelBuffer {
  const p = new Pen(BAZAAR_GEAR_SIZE, ...BROWN);
  if (id === 'awning') {
    const color = AWNING_COLORS[level % AWNING_COLORS.length]!;
    for (let stripe = 0; stripe < 7; stripe += 1) {
      const tone = stripe % 2 === 0 ? color : WHITE;
      p.rect(1 + stripe * 3, 3, 3, 7 + Math.min(level, 2), tone).rect(1 + stripe * 3 + 1, 10 + Math.min(level, 2), 1, 2, tone);
    }
    p.rect(3, 12, 2, 10, WOOD).rect(18, 12, 2, 10, WOOD).rect(1, 17, 21, 3, 0xc98450).rect(1, 17, 21, 1, 0xeaa56c);
  } else if (id === 'tea') {
    p.ball(11, 14, 7, 6, level === 0 ? BROWN : level === 1 ? METAL : YELLOW)
      .rect(19, 11, 2, 2, p.main)
      .rect(18, 13, 3, 2, p.main)
      .rect(2, 10, 2, 7, p.shade)
      .rect(8, 7, 7, 1, p.shade)
      .rect(10, 4, 3, 3, 0xe2443c);
    for (let steam = 0; steam <= level; steam += 1) p.rect(6 + steam * 5, 1 + (steam % 2), 1, 3, 0xc9c2ff);
  } else {
    p.rect(2, 2, 2, 20, WOOD)
      .rect(4, 4, 18, 13, level === 0 ? 0xc98450 : level === 1 ? SILVER : GOLD)
      .rect(6, 6, 14, 9, 0x2b2338)
      .ball(12.5, 10, 3, 3, YELLOW)
      .rect(12, 8, 1, 5, 0xa8642c);
    if (level > 0) p.rect(7, 7, 2, 2, WHITE).rect(17, 7, 2, 2, WHITE);
    if (level > 1) p.rect(7, 12, 2, 2, WHITE).rect(17, 12, 2, 2, WHITE);
  }
  return p.finish();
}

/** Filiżanka herbaty na przycisku straganu. */
export function paintTeaCup(): PixelBuffer {
  return new Pen(GOOD_ART_SIZE, ...BROWN)
    .rect(2, 7, 9, 6, WHITE)
    .rect(3, 7, 7, 1, 0xa8642c)
    .rect(11, 8, 3, 1, WHITE)
    .rect(13, 9, 1, 2, WHITE)
    .rect(11, 11, 3, 1, WHITE)
    .rect(4, 13, 6, 1, 0xd9cdb8)
    .rect(4, 3, 1, 2, 0xc9c2ff)
    .rect(8, 3, 1, 2, 0xc9c2ff)
    .finish();
}
