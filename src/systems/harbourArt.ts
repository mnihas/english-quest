/**
 * Rysunki przystani w pikselach (W-99): 18 ryb i sprzęt z szopy rybackiej.
 * Czysty TypeScript bez Phasera; teksturę robi z nich `ui/harbourTextures.ts`.
 */

import type { HarbourUpgradeId } from './harbourData';
import { PixelBuffer } from './pixelBuffer';

export const FISH_WIDTH = 36;
export const FISH_HEIGHT = 22;

const OUTLINE = 0x1a1220;
const EYE = 0x14121f;
const WHITE = 0xffffff;
export const MIDDLE_Y = 11;

type FishShape =
  | 'plain'
  | 'stripes'
  | 'dots'
  | 'sword'
  | 'shark'
  | 'crab'
  | 'jelly'
  | 'eel'
  | 'ray'
  | 'squid'
  | 'octopus';

export interface FishLook {
  readonly shape: FishShape;
  /** Wymiary tułowia; tylko dla zwykłych ryb. */
  readonly width?: number;
  readonly height?: number;
  readonly body: number;
  readonly belly: number;
  readonly fin: number;
}

/** Wygląd każdego gatunku z `harbour.json`. */
const FISH_LOOKS: Readonly<Record<string, FishLook>> = {
  sardine: { shape: 'plain', width: 20, height: 8, body: 0x8fa6c4, belly: 0xeef2f8, fin: 0xe6b84a },
  carp: { shape: 'plain', width: 24, height: 12, body: 0xb0803a, belly: 0xe6c07a, fin: 0x8a5a26 },
  perch: { shape: 'stripes', width: 22, height: 10, body: 0x6f9a45, belly: 0xd8e29a, fin: 0xe4572e },
  crab: { shape: 'crab', body: 0xe4572e, belly: 0xff9a6a, fin: 0x8a2a1a },
  trout: { shape: 'dots', width: 24, height: 9, body: 0x7d8f6a, belly: 0xe8d9b0, fin: 0xc96f5a },
  goldfish: { shape: 'plain', width: 17, height: 11, body: 0xff9a3d, belly: 0xffd166, fin: 0xffe6a0 },
  herring: { shape: 'plain', width: 23, height: 7, body: 0x4f7fb0, belly: 0xdbe8f4, fin: 0x3a5f8a },
  cod: { shape: 'dots', width: 25, height: 11, body: 0x8f8a5a, belly: 0xe0dcb0, fin: 0x6a663e },
  salmon: { shape: 'dots', width: 26, height: 10, body: 0xc0705f, belly: 0xf0c8b8, fin: 0x8a4a3e },
  jellyfish: { shape: 'jelly', body: 0xc58be0, belly: 0xecc8ff, fin: 0x8a5aa8 },
  pike: { shape: 'stripes', width: 28, height: 7, body: 0x5a8a55, belly: 0xcfe0a8, fin: 0x3e6640 },
  eel: { shape: 'eel', body: 0x6a7a4a, belly: 0xc9d09a, fin: 0x4a5634 },
  tuna: { shape: 'plain', width: 27, height: 12, body: 0x355c9a, belly: 0xcdd9ea, fin: 0xffd166 },
  ray: { shape: 'ray', body: 0x8a7aa8, belly: 0xc8bcdc, fin: 0x5e5078 },
  squid: { shape: 'squid', body: 0xe88aa0, belly: 0xffd0da, fin: 0xa8506a },
  octopus: { shape: 'octopus', body: 0xd8573c, belly: 0xffa07a, fin: 0x8e2f22 },
  swordfish: { shape: 'sword', width: 24, height: 9, body: 0x3f6f9f, belly: 0xd6e4f0, fin: 0x28486a },
  shark: { shape: 'shark', width: 29, height: 11, body: 0x74839a, belly: 0xdfe6ee, fin: 0x55627a },
};

/** Zbiera piksele, a na koniec dokłada ciemny obrys. */
export class SpriteCanvas {
  private readonly pixels = new Map<number, number>();

  set(x: number, y: number, color: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    // Skrajny rząd zostaje na obrys.
    if (px <= 0 || py <= 0 || px >= FISH_WIDTH - 1 || py >= FISH_HEIGHT - 1) return;
    this.pixels.set(py * FISH_WIDTH + px, color);
  }

  clear(x: number, y: number): void {
    this.pixels.delete(y * FISH_WIDTH + x);
  }

  /** Elipsa z jaśniejszym brzuchem. */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: number, belly = color): void {
    for (let y = -ry; y <= ry; y += 1) {
      for (let x = -rx; x <= rx; x += 1) {
        if ((x / rx) ** 2 + (y / ry) ** 2 > 1.02) continue;
        this.set(cx + x, cy + y, y > ry * 0.25 ? belly : color);
      }
    }
  }

  eye(x: number, y: number): void {
    this.set(x, y, WHITE);
    this.set(x + 1, y, EYE);
  }

  toBuffer(silhouette: number | null): PixelBuffer {
    const buffer = new PixelBuffer(FISH_WIDTH, FISH_HEIGHT);
    const edge = silhouette ?? OUTLINE;
    for (const at of this.pixels.keys()) {
      const x = at % FISH_WIDTH;
      const y = Math.floor(at / FISH_WIDTH);
      buffer.set(x + 1, y, edge);
      buffer.set(x - 1, y, edge);
      buffer.set(x, y + 1, edge);
      buffer.set(x, y - 1, edge);
    }
    for (const [at, color] of this.pixels) {
      buffer.set(at % FISH_WIDTH, Math.floor(at / FISH_WIDTH), silhouette ?? color);
    }
    return buffer;
  }
}

/** Zwykła ryba: ogon, płetwa grzbietowa, tułów i wzór. */
export function paintSwimmer(c: SpriteCanvas, look: FishLook): void {
  const rx = (look.width ?? 24) / 2 - 2;
  const ry = (look.height ?? 10) / 2;
  const cx = 19;
  for (let step = 0; step < 6; step += 1) {
    for (let y = -step; y <= step; y += 1) c.set(cx - rx - step + 1, MIDDLE_Y + y * 0.8, look.fin);
  }
  if (look.shape === 'shark') {
    for (let step = 0; step < 6; step += 1) {
      for (let x = 0; x <= step; x += 1) c.set(cx - 2 + x * 0.7, MIDDLE_Y - ry - 5 + step, look.body);
    }
  } else {
    for (let x = -4; x < 4; x += 1) {
      const height = x > 1 ? 2 : 3;
      for (let y = 0; y < height; y += 1) c.set(cx + x - 1, MIDDLE_Y - ry - 2 + y, look.fin);
    }
  }
  c.ellipse(cx, MIDDLE_Y, rx, ry, look.body, look.belly);
  if (look.shape === 'stripes') {
    for (let x = -rx + 3; x < rx - 3; x += 4) {
      for (let y = -ry + 1; y < ry * 0.3; y += 1) {
        if ((x / rx) ** 2 + (y / ry) ** 2 < 0.8) c.set(cx + x, MIDDLE_Y + y, 0x3e5a2a);
      }
    }
  }
  if (look.shape === 'dots') {
    for (let x = -rx + 3; x < rx - 4; x += 3) {
      c.set(cx + x, MIDDLE_Y - ry / 2 + (Math.abs(x) % 2 < 1 ? 0 : 1), look.fin);
    }
  }
  if (look.shape === 'sword') {
    for (let x = 0; x < 7; x += 1) c.set(cx + rx + x, MIDDLE_Y, 0xdfe6ee);
  }
  for (let y = 0; y < 3; y += 1) c.set(cx - 1 - y, MIDDLE_Y + 1 + y, look.fin);
  c.eye(cx + rx - 4, MIDDLE_Y - 1);
}

function paintCrab(c: SpriteCanvas, { body, belly, fin }: FishLook): void {
  const cx = 18;
  c.ellipse(cx, 13, 8, 5, body);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      c.set(cx + side * (8 + i), 14 + i, fin);
      c.set(cx + side * (6 + i), 17 + i * 0.6, fin);
    }
    c.ellipse(cx + side * 11, 7, 2, 2, belly);
    c.set(cx + side * 9, 10, body);
    c.set(cx + side * 10, 9, body);
    c.set(cx + side * 3, 8, body);
    c.set(cx + side * 3, 7, WHITE);
  }
  for (let x = -3; x < 4; x += 1) c.set(cx + x, 15, belly);
}

function paintJelly(c: SpriteCanvas, { body, belly, fin }: FishLook): void {
  const cx = 18;
  c.ellipse(cx, 8, 8, 5, body);
  for (let y = 10; y < 14; y += 1) for (let x = 8; x < 29; x += 1) c.clear(x, y);
  for (let i = -6; i <= 6; i += 3) {
    for (let y = 10; y < 19; y += 1) {
      c.set(cx + i + Math.sin(y * 1.1 + i), y, i % 2 === 0 ? fin : belly);
    }
  }
  for (let x = -4; x < 0; x += 1) c.set(cx + x, 5, belly);
  c.set(16, 8, EYE);
  c.set(20, 8, EYE);
}

export function paintEel(c: SpriteCanvas, { body, belly }: FishLook): void {
  const wave = (x: number): number => MIDDLE_Y + Math.sin(x * 0.42) * 4;
  for (let x = 3; x < 33; x += 1) {
    for (let t = -1; t <= 2; t += 1) c.set(x, wave(x) + t, t > 0 ? belly : body);
  }
  c.eye(30, wave(30));
}

function paintRay(c: SpriteCanvas, { body, belly, fin }: FishLook): void {
  for (let x = -12; x <= 12; x += 1) {
    for (let y = -6; y <= 6; y += 1) {
      if (Math.abs(x) / 12 + Math.abs(y) / 6 <= 1) c.set(20 + x, MIDDLE_Y + y, y > 2 ? belly : body);
    }
  }
  for (let x = 0; x < 8; x += 1) c.set(9 - x, MIDDLE_Y + x * 0.4, fin);
  c.eye(23, MIDDLE_Y - 2);
  c.eye(18, MIDDLE_Y - 2);
}

function paintSquid(c: SpriteCanvas, { body, belly, fin }: FishLook): void {
  for (let x = 0; x < 14; x += 1) {
    const half = Math.min(4, x * 0.6);
    for (let y = -half; y <= half; y += 1) c.set(5 + x, MIDDLE_Y + y, y > 1 ? belly : body);
  }
  for (let step = 0; step < 5; step += 1) {
    for (let y = -step; y <= step; y += 1) c.set(4 + step, MIDDLE_Y + y * 1.3, fin);
  }
  c.ellipse(21, MIDDLE_Y, 4, 4, body);
  for (let i = -3; i <= 3; i += 2) {
    for (let x = 24; x < 32; x += 1) c.set(x, MIDDLE_Y + i + Math.sin(x + i), belly);
  }
  c.eye(20, MIDDLE_Y - 1);
}

function paintOctopus(c: SpriteCanvas, { body, belly }: FishLook): void {
  const cx = 18;
  c.ellipse(cx, 8, 7, 6, body);
  for (let i = -6; i <= 6; i += 3) {
    for (let y = 12; y < 19; y += 1) {
      const spread = i * (1 + (y - 12) * 0.11);
      c.set(cx + spread + Math.sin(y + i) * 0.8, y, i % 2 === 0 ? belly : body);
    }
  }
  c.eye(15, 8);
  c.eye(20, 8);
  for (let x = -2; x < 1; x += 1) c.set(cx + x, 4, belly);
}

export function hasFishLook(id: string): boolean {
  return FISH_LOOKS[id] !== undefined;
}

/** Rysunek gatunku; `silhouette` maluje go jednym kolorem. */
export function paintFish(id: string, silhouette: number | null = null): PixelBuffer {
  const look = FISH_LOOKS[id];
  if (look === undefined) throw new RangeError(`harbourArt: nieznana ryba ${id}`);
  const canvas = new SpriteCanvas();
  if (look.shape === 'crab') paintCrab(canvas, look);
  else if (look.shape === 'jelly') paintJelly(canvas, look);
  else if (look.shape === 'eel') paintEel(canvas, look);
  else if (look.shape === 'ray') paintRay(canvas, look);
  else if (look.shape === 'squid') paintSquid(canvas, look);
  else if (look.shape === 'octopus') paintOctopus(canvas, look);
  else paintSwimmer(canvas, look);
  return canvas.toBuffer(silhouette);
}

/** Bok kwadratowego rysunku sprzętu z szopy. */
export const GEAR_ART_SIZE = 32;
/** Materiał sprzętu: drewno, miedź, stal i złoto. */
const GEAR_COLORS = [
  { base: 0x8a5a36, light: 0xb98556 },
  { base: 0xc9783e, light: 0xf0ab74 },
  { base: 0x8f9bb0, light: 0xd5dcea },
  { base: 0xe0a93a, light: 0xffe08a },
] as const;

function paintRod(b: PixelBuffer, { base, light }: { base: number; light: number }): void {
  for (let i = 0; i < 24; i += 1) {
    const y = 28 - i;
    b.rect(2 + i, y - 1, 3, 4, OUTLINE);
  }
  for (let i = 0; i < 24; i += 1) {
    b.rect(3 + i, 28 - i, 2, 2, i < 7 ? 0x4a2a1c : base);
    b.set(3 + i, 28 - i, i < 7 ? 0x6a4028 : light);
  }
  for (let y = 5; y < 22; y += 1) b.set(27, y, 0xf2eeff);
  b.rect(25, 21, 5, 5, OUTLINE);
  b.rect(26, 22, 3, 2, 0xe4572e);
  b.rect(26, 24, 3, 1, WHITE);
}

function paintReelArt(b: PixelBuffer, { base, light }: { base: number; light: number }): void {
  for (let y = 0; y < GEAR_ART_SIZE; y += 1) {
    for (let x = 0; x < GEAR_ART_SIZE; x += 1) {
      const far = Math.hypot(x - 13, y - 16);
      if (far > 12.5) continue;
      if (far > 11.3 || (far > 6 && far <= 7)) b.set(x, y, OUTLINE);
      else if (far > 7) b.set(x, y, x + y < 27 ? light : base);
      else b.set(x, y, y % 2 === 0 ? 0xe8e3ff : 0xb9b2d8);
    }
  }
  b.rect(11, 14, 14, 5, OUTLINE);
  b.rect(12, 15, 13, 3, base);
  b.rect(24, 11, 6, 11, OUTLINE);
  b.rect(25, 12, 4, 9, 0xe4572e);
}

function paintBait(b: PixelBuffer, { base, light }: { base: number; light: number }): void {
  [0xff9a6a, 0x8ef0b0, 0xc58be0].forEach((color, index) => {
    b.rect(5 + index * 8, 6 + (index % 2) * 2, 7, 9, OUTLINE);
    b.rect(6 + index * 8, 7 + (index % 2) * 2, 5, 7, color);
  });
  b.rect(2, 12, 28, 17, OUTLINE);
  b.rect(3, 13, 26, 15, base);
  b.rect(3, 13, 26, 2, light);
  b.rect(2, 18, 28, 1, OUTLINE);
  b.rect(13, 16, 6, 6, OUTLINE);
  b.rect(14, 17, 4, 4, 0xe4572e);
}

/** Rysunek sprzętu; każdy poziom ma lepszy materiał. */
export function paintGear(id: HarbourUpgradeId, level: number): PixelBuffer {
  const buffer = new PixelBuffer(GEAR_ART_SIZE, GEAR_ART_SIZE);
  const color = GEAR_COLORS[Math.min(GEAR_COLORS.length - 1, Math.max(0, level))]!;
  if (id === 'rod') paintRod(buffer, color);
  else if (id === 'reel') paintReelArt(buffer, color);
  else paintBait(buffer, color);
  return buffer;
}
