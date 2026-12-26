/**
 * Rysunki ulepszeń warsztatu (W-111) z `src/data/workshopArt.json`.
 * Każdy rysunek ma 16×16 dużych pikseli; znaki `1` i `2` to metal w kolorze
 * kupionego poziomu (0 żelazo, 1 brąz, 2 srebro, 3 złoto, 4 diament, 5 rubin), reszta z `palette`,
 * a `.` jest przezroczysty. Czysty TypeScript — da się testować w Vitest.
 */

import rawArt from '../data/workshopArt.json';
import type { WorkshopArtData } from './types';
import { PixelBuffer } from './pixelBuffer';

export const WORKSHOP_ART = rawArt as unknown as WorkshopArtData;

export type WorkshopArtName = keyof WorkshopArtData['art'];

function parseHex(color: string): number | null {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return null;
  return Number.parseInt(color.slice(1), 16);
}

/**
 * Rysuje ulepszenie jako bufor pikseli. `materialLevel` wybiera kolory
 * metalu z `materials` (za duże wartości zostają na ostatnim poziomie).
 */
export function workshopArtBuffer(
  name: WorkshopArtName,
  materialLevel = 0,
  art: WorkshopArtData = WORKSHOP_ART,
): PixelBuffer {
  const width = Number.isFinite(art.width) ? Math.floor(art.width) : 16;
  const height = Number.isFinite(art.height) ? Math.floor(art.height) : 16;
  const buffer = new PixelBuffer(width, height);
  const level = Math.max(0, Math.min(art.materials.length - 1, Math.floor(materialLevel)));
  const rows = art.levelArt[name]?.[String(level)] ?? art.art[name] ?? [];
  const material = art.materials[level] ?? { '1': '#000000', '2': '#000000' };

  for (let y = 0; y < rows.length && y < height; y += 1) {
    const row = rows[y] ?? '';
    for (let x = 0; x < row.length && x < width; x += 1) {
      const char = row[x] ?? '.';
      if (char === '.') continue;
      let color: string | undefined;
      if (char === '1' || char === '2') color = material[char];
      else color = art.palette[char];
      if (color === undefined) continue;
      const value = parseHex(color);
      if (value === null) continue;
      buffer.set(x, y, value);
    }
  }
  return buffer;
}
