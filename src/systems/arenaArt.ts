/**
 * Grafika areny (W-114) rysowana w kodzie z `src/data/arenaArt.json`:
 * piasek, mur z chorągwiami i widownia. Wszystko bez Phasera — da się
 * sprawdzić testem, a `ui/arenaBackdrop.ts` zamienia obraz na teksturę.
 */
import { ART_SCALE, PixelBuffer } from './pixelBuffer';
import type { ArenaArtData, ArenaCrowdEntry } from './types';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Ile grup widowni podskakuje na przemian (W-114). */
export const ARENA_CROWD_GROUPS = 3;

/** Widownia po sprawdzeniu danych z `arenaArt.json`. */
export interface ParsedArenaArt {
  width: number;
  repeatFromRow: number;
  palette: Record<string, number>;
  shirts: readonly number[];
  looks: readonly (readonly [number, number])[];
  outline: number;
  crowd: readonly ArenaCrowdEntry[];
  rows: readonly string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseHexColor(value: unknown, where: string): number {
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
    throw new RangeError(`arenaArt: zły kolor (${where})`);
  }
  return Number.parseInt(value.slice(1), 16);
}

/**
 * Sprawdza `arenaArt.json` raz, przy wczytaniu: szerokość i długość wierszy,
 * znane znaki, kolory koszul i wyglądu widowni oraz numery w kolorach (W-114).
 */
export function parseArenaArt(data: ArenaArtData): ParsedArenaArt {
  const raw = data as unknown;
  if (!isRecord(raw)) throw new RangeError('arenaArt: brak danych');

  const rawWidth = raw.width;
  if (typeof rawWidth !== 'number' || !Number.isInteger(rawWidth) || rawWidth < 1) {
    throw new RangeError('arenaArt: zła szerokość');
  }
  const width = rawWidth;

  if (!isRecord(raw.palette) || Object.keys(raw.palette).length === 0) {
    throw new RangeError('arenaArt: brak palety');
  }
  const palette: Record<string, number> = {};
  for (const [char, value] of Object.entries(raw.palette)) {
    if (char.length !== 1) throw new RangeError(`arenaArt: zły znak palety "${char}"`);
    palette[char] = parseHexColor(value, `palette.${char}`);
  }

  if (!Array.isArray(raw.rows) || raw.rows.length === 0) {
    throw new RangeError('arenaArt: brak wierszy');
  }
  const rows: string[] = [];
  for (const row of raw.rows) {
    if (typeof row !== 'string' || row.length !== width) {
      throw new RangeError('arenaArt: wiersz o złej długości');
    }
    for (const char of row) {
      if (palette[char] === undefined) {
        throw new RangeError(`arenaArt: nieznany znak "${char}"`);
      }
    }
    rows.push(row);
  }

  const repeatFromRow = raw.repeatFromRow;
  if (
    typeof repeatFromRow !== 'number' ||
    !Number.isInteger(repeatFromRow) ||
    repeatFromRow < 0 ||
    repeatFromRow >= rows.length
  ) {
    throw new RangeError('arenaArt: zły wiersz powtarzania podłogi');
  }

  if (!Array.isArray(raw.shirts) || raw.shirts.length === 0) {
    throw new RangeError('arenaArt: brak kolorów koszul');
  }
  const shirts = raw.shirts.map((value, index) => parseHexColor(value, `shirts.${String(index)}`));

  if (!Array.isArray(raw.looks) || raw.looks.length === 0) {
    throw new RangeError('arenaArt: brak wyglądów widowni');
  }
  const looks: Array<readonly [number, number]> = [];
  for (let index = 0; index < raw.looks.length; index += 1) {
    const look = raw.looks[index];
    if (!Array.isArray(look) || look.length !== 2) {
      throw new RangeError(`arenaArt: zły wygląd widowni ${String(index)}`);
    }
    looks.push([
      parseHexColor(look[0], `looks.${String(index)}.skóra`),
      parseHexColor(look[1], `looks.${String(index)}.włosy`),
    ]);
  }

  const outline = parseHexColor(raw.outline, 'outline');

  if (!Array.isArray(raw.crowd)) throw new RangeError('arenaArt: brak widowni');
  const crowd: ArenaCrowdEntry[] = [];
  for (const entry of raw.crowd) {
    if (!Array.isArray(entry) || entry.length !== 4) {
      throw new RangeError('arenaArt: zły wpis widowni');
    }
    const [x, y, shirt, look] = entry as unknown[];
    if (
      typeof x !== 'number' ||
      !Number.isInteger(x) ||
      x < 0 ||
      x > width ||
      typeof y !== 'number' ||
      !Number.isInteger(y) ||
      y < 0
    ) {
      throw new RangeError('arenaArt: złe miejsce widowni');
    }
    if (
      typeof shirt !== 'number' ||
      !Number.isInteger(shirt) ||
      shirt < 0 ||
      shirt >= shirts.length
    ) {
      throw new RangeError('arenaArt: widownia wskazuje nieistniejącą koszulę');
    }
    if (
      typeof look !== 'number' ||
      !Number.isInteger(look) ||
      look < 0 ||
      look >= looks.length
    ) {
      throw new RangeError('arenaArt: widownia wskazuje nieistniejący wygląd');
    }
    crowd.push([x, y, shirt, look]);
  }

  return { width, repeatFromRow, palette, shirts, looks, outline, crowd, rows };
}

function bufferSize(screenWidth: number, screenHeight: number): { width: number; height: number } {
  return {
    width: Math.max(1, Math.ceil(screenWidth / ART_SCALE)),
    height: Math.max(1, Math.ceil(screenHeight / ART_SCALE)),
  };
}

/** Lewy brzeg środkowego segmentu muru (w dużych pikselach). */
export function arenaSegmentLeft(bufferWidth: number, segmentWidth: number): number {
  return Math.floor(bufferWidth / 2) - segmentWidth / 2;
}

/**
 * Tło areny na cały ekran: segment muru powtarzany w poziomie od środka,
 * a poniżej ostatniego wiersza wiersze od `repeatFromRow` (W-114).
 */
export function paintArenaBackdrop(
  art: ParsedArenaArt,
  screenWidth: number,
  screenHeight: number,
): PixelBuffer {
  const { width, height } = bufferSize(screenWidth, screenHeight);
  const buffer = new PixelBuffer(width, height);
  const left = arenaSegmentLeft(width, art.width);
  const floorRows = art.rows.length - art.repeatFromRow;

  for (let y = 0; y < height; y += 1) {
    const row =
      y < art.rows.length
        ? art.rows[y]!
        : art.rows[art.repeatFromRow + ((y - art.rows.length) % floorRows)]!;
    for (let x = 0; x < width; x += 1) {
      let column = (x - left) % art.width;
      if (column < 0) column += art.width;
      const color = art.palette[row[column]!]!;
      buffer.set(x, y, color);
    }
  }
  return buffer;
}

function drawCrowdMember(
  buffer: PixelBuffer,
  x: number,
  y: number,
  shirt: number,
  skin: number,
  hair: number,
  outline: number,
): void {
  const top = y - 6;
  // Obrys głowy i tułowia.
  buffer.rect(x - 4, top - 1, 8, 8, outline);
  buffer.rect(x - 5, top + 6, 10, 6, outline);
  // Twarz, włosy, oczy i koszula.
  buffer.rect(x - 3, top, 6, 6, skin);
  buffer.rect(x - 3, top, 6, 2, hair);
  buffer.rect(x - 3, top + 2, 1, 2, hair);
  buffer.rect(x + 2, top + 2, 1, 2, hair);
  buffer.rect(x - 2, top + 3, 1, 1, outline);
  buffer.rect(x + 1, top + 3, 1, 1, outline);
  buffer.rect(x - 4, top + 7, 8, 4, shirt);
}

/**
 * Widownia podzielona na trzy grupy, które podskakują na przemian (W-114).
 * Każda grupa to osobna przezroczysta warstwa nad tłem areny.
 */
export function paintArenaCrowd(
  art: ParsedArenaArt,
  screenWidth: number,
  screenHeight: number,
  group: number,
): PixelBuffer {
  const { width, height } = bufferSize(screenWidth, screenHeight);
  const buffer = new PixelBuffer(width, height);
  const left = arenaSegmentLeft(width, art.width);

  art.crowd.forEach((member, index) => {
    if (index % ARENA_CROWD_GROUPS !== group) return;
    const shirt = art.shirts[member[2]]!;
    const look = art.looks[member[3]]!;
    const base = left + member[0];
    const firstRepeat = Math.floor((0 - base) / art.width) - 1;
    const lastRepeat = Math.ceil((width - base) / art.width) + 1;
    for (let repeat = firstRepeat; repeat <= lastRepeat; repeat += 1) {
      drawCrowdMember(
        buffer,
        base + repeat * art.width,
        member[1],
        shirt,
        look[0],
        look[1],
        art.outline,
      );
    }
  });
  return buffer;
}
