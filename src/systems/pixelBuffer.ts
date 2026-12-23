/**
 * Mały bufor pikseli do rysowania grafiki w kodzie (mapa wyspy, ściany
 * kopalni, skały). Czysty TypeScript bez Phasera — test sprawdza wynik,
 * a `ui/artTextures.ts` zamienia bufor na teksturę.
 */

/** Ile pikseli gry przypada na jeden „duży” piksel grafiki. */
export const ART_SCALE = 3;

export class PixelBuffer {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(width: number, height: number) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.data = new Uint8ClampedArray(this.width * this.height * 4);
  }

  /** Stawia piksel; `alpha` poniżej 1 miesza kolor z tym, co już jest. */
  set(x: number, y: number, color: number, alpha = 1): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    const at = (py * this.width + px) * 4;
    const keep = 1 - alpha;
    this.data[at] = ((color >> 16) & 255) * alpha + this.data[at]! * keep;
    this.data[at + 1] = ((color >> 8) & 255) * alpha + this.data[at + 1]! * keep;
    this.data[at + 2] = (color & 255) * alpha + this.data[at + 2]! * keep;
    this.data[at + 3] = Math.max(this.data[at + 3]!, 255 * alpha);
  }

  rect(x: number, y: number, width: number, height: number, color: number, alpha = 1): void {
    for (let py = 0; py < height; py += 1) {
      for (let px = 0; px < width; px += 1) this.set(x + px, y + py, color, alpha);
    }
  }

  /** Przezroczystość piksela 0–255 (poza obrazem 0). */
  alphaAt(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.data[(y * this.width + x) * 4 + 3]!;
  }
}

/** Stała „losowa” liczba 0–1 dla punktu — ten sam punkt daje zawsze to samo. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(Math.floor(x), 374761393) + Math.imul(Math.floor(y), 668265263);
  h = Math.imul(h + Math.imul(seed, 1274126177), 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Gładki szum 0–1 o podanej wielkości plam. */
export function noise2(x: number, y: number, size: number, seed = 0): number {
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  const fx = x / size - gx;
  const fy = y / size - gy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash2(gx, gy, seed) * (1 - sx) + hash2(gx + 1, gy, seed) * sx;
  const low = hash2(gx, gy + 1, seed) * (1 - sx) + hash2(gx + 1, gy + 1, seed) * sx;
  return top * (1 - sy) + low * sy;
}
