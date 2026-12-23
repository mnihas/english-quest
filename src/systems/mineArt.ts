/**
 * Grafika kopalni (W-105) rysowana w kodzie: cztery krainy podziemi, ściana
 * z belkami i torami oraz bryły skał z kruszcem. Wszystko bez Phasera.
 * Skały na jednym poziomie wyglądają tak samo cennie, więc obrazek nigdy
 * nie podpowiada, która odpowiedź jest dobra.
 */
import { PixelBuffer, hash2, noise2 } from './pixelBuffer';
import type { MineRoom, MineRoomsData } from './types';

export type MineBiomeId = 'shaft' | 'ice' | 'lava' | 'treasury';

export interface MineBiome {
  id: MineBiomeId;
  /** Od którego poziomu zaczyna się ta kraina. */
  from: number;
  /** Ściana od najciemniejszego do najjaśniejszego odcienia. */
  wall: readonly [number, number, number];
  floor: readonly [number, number];
  /** Skała: światło, środek, cień. */
  rock: readonly [number, number, number];
  ore: readonly [number, number];
  /** Kolor światła lampy i unoszących się iskier. */
  light: number;
}

export const MINE_BIOMES: readonly MineBiome[] = [
  {
    id: 'shaft',
    from: 1,
    wall: [0x2a1f2e, 0x3a2b3a, 0x4b3844],
    floor: [0x5d4038, 0x3c2830],
    rock: [0xb7a08e, 0x8c7468, 0x5f4c4b],
    ore: [0xffd166, 0xfff3c4],
    light: 0xffb050,
  },
  {
    id: 'ice',
    from: 11,
    wall: [0x16263f, 0x1f3857, 0x2b4d72],
    floor: [0x4f7ea3, 0x274766],
    rock: [0xb9dcef, 0x7ba9c9, 0x4a7398],
    ore: [0x7df0ff, 0xffffff],
    light: 0x8fe4ff,
  },
  {
    id: 'lava',
    from: 21,
    wall: [0x2c1420, 0x451c26, 0x5f2a2b],
    floor: [0x6b3230, 0x35161f],
    rock: [0x9a7478, 0x6b4a53, 0x432d38],
    ore: [0xff7a2f, 0xffe08a],
    light: 0xff7a2f,
  },
  {
    id: 'treasury',
    from: 31,
    wall: [0x24183f, 0x35235a, 0x4a3378],
    floor: [0x6a4a94, 0x33215a],
    rock: [0xc3a9e6, 0x8d70bd, 0x5b4488],
    ore: [0xff8ad8, 0xffffff],
    light: 0xffd166,
  },
];

const OUTLINE = 0x1a1220;
const GOLD: readonly [number, number] = [0xffd166, 0xfff6d0];
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const BIOME_COLOR = /^(next\.)?(rock|ore)\.[012]$/;

/** Komory z `mineRooms.json` po sprawdzeniu danych (W-108). */
export interface ParsedMineRooms {
  width: number;
  height: number;
  /** Stałe kolory znaków już jako liczba `0xrrggbb`. */
  palette: Record<string, number>;
  biomePalette: Record<string, string>;
  rooms: readonly MineRoom[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseHexColor(value: unknown, where: string): number {
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
    throw new RangeError(`mineRooms: zły kolor (${where})`);
  }
  return Number.parseInt(value.slice(1), 16);
}

/**
 * Sprawdza `mineRooms.json` raz, przy wczytaniu: rozmiar, kolory, jednakową
 * długość wierszy, tylko znane znaki i komora dla każdej cyfry 0–9 (W-108).
 */
export function parseMineRooms(data: MineRoomsData): ParsedMineRooms {
  const raw = data as unknown;
  if (!isRecord(raw)) throw new RangeError('mineRooms: brak danych');
  const rawWidth = raw.width;
  const rawHeight = raw.height;
  if (typeof rawWidth !== 'number' || !Number.isInteger(rawWidth) || rawWidth < 1) {
    throw new RangeError('mineRooms: zła szerokość');
  }
  if (typeof rawHeight !== 'number' || !Number.isInteger(rawHeight) || rawHeight < 1) {
    throw new RangeError('mineRooms: zła wysokość');
  }
  const width = rawWidth;
  const height = rawHeight;

  if (!isRecord(raw.palette)) throw new RangeError('mineRooms: brak palety');
  const palette: Record<string, number> = {};
  for (const [char, value] of Object.entries(raw.palette)) {
    if (char.length !== 1 || char === '.') {
      throw new RangeError(`mineRooms: zły znak palety "${char}"`);
    }
    palette[char] = parseHexColor(value, `palette.${char}`);
  }

  if (!isRecord(raw.biomePalette)) throw new RangeError('mineRooms: brak palety krain');
  const biomePalette: Record<string, string> = {};
  for (const [char, value] of Object.entries(raw.biomePalette)) {
    if (char.length !== 1 || char === '.') {
      throw new RangeError(`mineRooms: zły znak palety krain "${char}"`);
    }
    if (typeof value !== 'string' || !BIOME_COLOR.test(value)) {
      throw new RangeError(`mineRooms: zły kolor krainy ${char}`);
    }
    if (palette[char] !== undefined) {
      throw new RangeError(`mineRooms: znak "${char}" w dwóch paletach`);
    }
    biomePalette[char] = value;
  }
  const known = new Set([...Object.keys(palette), ...Object.keys(biomePalette)]);

  if (!Array.isArray(raw.rooms) || raw.rooms.length === 0) {
    throw new RangeError('mineRooms: pusta lista komór');
  }
  const seenIds = new Set<string>();
  const seenDigits = new Set<number>();
  const rooms: MineRoom[] = [];
  for (const item of raw.rooms) {
    if (!isRecord(item)) throw new RangeError('mineRooms: komora nie jest obiektem');
    if (typeof item.id !== 'string' || item.id.trim() === '') {
      throw new RangeError('mineRooms: komora bez id');
    }
    if (seenIds.has(item.id)) {
      throw new RangeError(`mineRooms: powtórzone id "${item.id}"`);
    }
    seenIds.add(item.id);
    const digit = item.levelDigit;
    if (typeof digit !== 'number' || !Number.isInteger(digit) || digit < 0 || digit > 9) {
      throw new RangeError(`mineRooms: ${item.id} ma złą cyfrę poziomu`);
    }
    if (seenDigits.has(digit)) {
      throw new RangeError(`mineRooms: powtórzona cyfra ${String(digit)}`);
    }
    seenDigits.add(digit);
    if (!Array.isArray(item.rows) || item.rows.length !== height) {
      throw new RangeError(`mineRooms: ${item.id} ma złą liczbę wierszy`);
    }
    const rows: string[] = [];
    for (const row of item.rows) {
      if (typeof row !== 'string' || row.length !== width) {
        throw new RangeError(`mineRooms: ${item.id} ma wiersz o złej długości`);
      }
      for (const char of row) {
        if (char !== '.' && !known.has(char)) {
          throw new RangeError(`mineRooms: ${item.id} ma nieznany znak "${char}"`);
        }
      }
      rows.push(row);
    }
    rooms.push({ id: item.id, levelDigit: digit, rows });
  }
  for (let digit = 0; digit <= 9; digit += 1) {
    if (!seenDigits.has(digit)) {
      throw new RangeError(`mineRooms: brak komory dla cyfry ${String(digit)}`);
    }
  }
  return { width, height, palette, biomePalette, rooms };
}

/** Kraina podziemi dla poziomu kopalni. */
export function mineBiome(level: number): MineBiome {
  let found = MINE_BIOMES[0]!;
  for (const biome of MINE_BIOMES) {
    if (level >= biome.from) found = biome;
  }
  return found;
}

/** Kraina o jeden stopień niżej; w Skarbcu zostaje ta sama (W-108). */
export function nextMineBiome(level: number): MineBiome {
  const current = mineBiome(level);
  const index = MINE_BIOMES.indexOf(current);
  return MINE_BIOMES[Math.min(MINE_BIOMES.length - 1, index + 1)] ?? current;
}

/** Komora dla poziomu: decyduje ostatnia cyfra numeru poziomu (W-108). */
export function mineRoomForLevel(rooms: ParsedMineRooms, level: number): MineRoom {
  const safe = Number.isFinite(level) ? Math.abs(Math.trunc(level)) : 0;
  const digit = safe % 10;
  const room = rooms.rooms.find((item) => item.levelDigit === digit);
  if (room === undefined) {
    throw new RangeError(`mineRooms: brak komory dla cyfry ${String(digit)}`);
  }
  return room;
}

/** Maluje komorę z danych: znak `L M D A B` bierze kolory krainy, `n N` następnej. */
export function paintMineRoom(
  rooms: ParsedMineRooms,
  room: MineRoom,
  biome: MineBiome,
  next: MineBiome,
): PixelBuffer {
  const buffer = new PixelBuffer(rooms.width, rooms.height);
  const fromBiome = new Map<string, number>();
  for (const [char, ref] of Object.entries(rooms.biomePalette)) {
    const parts = ref.split('.');
    const fromNext = parts[0] === 'next';
    const target = fromNext ? next : biome;
    const rest = fromNext ? parts.slice(1) : parts;
    const index = Number(rest[1]);
    const color = rest[0] === 'rock' ? target.rock[index] : target.ore[index];
    if (color !== undefined) fromBiome.set(char, color);
  }
  for (let y = 0; y < room.rows.length; y += 1) {
    const row = room.rows[y] ?? '';
    for (let x = 0; x < row.length; x += 1) {
      const char = row[x] ?? '.';
      if (char === '.') continue;
      const color = rooms.palette[char] ?? fromBiome.get(char);
      if (color !== undefined) buffer.set(x, y, color);
    }
  }
  return buffer;
}

/** Bryła skały o dokładnym rozmiarze, więc piksele nigdy się nie rozciągają. */
export function paintRock(
  width: number,
  height: number,
  biome: MineBiome,
  golden: boolean,
  seed: number,
  level = 1,
): PixelBuffer {
  const b = new PixelBuffer(width, height);
  const w = b.width;
  const h = b.height;
  // Kształt zależy od numeru poziomu, ale ten sam poziom wygląda zawsze tak samo (W-108).
  const levelSeed = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const s = seed + levelSeed * 131;
  const inside = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const nx = Math.abs((x + 0.5) / w - 0.5) * 2;
    const ny = Math.abs((y + 0.5) / h - 0.5) * 2;
    const bump = (noise2(x, y, 9, s) - 0.5) * 0.16;
    return Math.pow(nx, 5) + Math.pow(ny, 5) < 0.94 + bump;
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      if (edge) {
        b.set(x, y, OUTLINE);
        continue;
      }
      // Płaskie ścianki zamiast gładkiego cienia: skała wygląda na łupaną.
      const facet = noise2(x + y * 0.6, y - x * 0.35, 13, s + 3);
      const light = 0.95 - (y / h) * 0.85 + (facet - 0.5) * 0.75 - (x / w) * 0.12;
      let color = light > 0.68 ? biome.rock[0] : light > 0.32 ? biome.rock[1] : biome.rock[2];
      if (hash2(x, y, s) > 0.985) color = biome.rock[2];
      b.set(x, y, color);
    }
  }
  const ore = golden ? GOLD : biome.ore;
  const nuggets = golden ? 13 : 7;
  for (let i = 0; i < nuggets; i += 1) {
    // Kruszec leży przy brzegach, środek zostaje dla napisu.
    const angle = ((i + hash2(i, s, 9) * 0.7) / nuggets) * Math.PI * 2;
    const cx = Math.round(w / 2 + Math.cos(angle) * w * 0.41);
    const cy = Math.round(h / 2 + Math.sin(angle) * h * 0.36);
    const size = 2 + Math.floor(hash2(s, i, 12) * 3);
    for (let dy = -size; dy <= size; dy += 1) {
      for (let dx = -size; dx <= size; dx += 1) {
        const far = Math.abs(dx) + Math.abs(dy);
        if (far > size || !inside(cx + dx * 2, cy + dy * 2)) continue;
        b.set(cx + dx, cy + dy, far === size ? OUTLINE : dx + dy < 0 ? ore[1] : ore[0]);
      }
    }
  }
  return b;
}

export interface MineBackdropSpec {
  width: number;
  height: number;
  /** Wysokość dolnej krawędzi paska górnego. */
  top: number;
  /** Linia podłogi, na której stoi bohater. */
  ground: number;
  /** Punkty, w których wisi lampa. */
  lamps: ReadonlyArray<{ x: number; y: number }>;
  biome: MineBiome;
  /** Numer poziomu: szum, kruszec w ścianie i kształt skał (W-108). */
  level: number;
  /** Poziom złotej żyły (5, 10, 15…): trzykrotnie więcej złota w ścianie. */
  golden: boolean;
}

function paintCrystal(b: PixelBuffer, x: number, base: number, size: number, biome: MineBiome): void {
  for (let i = 0; i < 3; i += 1) {
    const height = Math.round(size * (i === 1 ? 1 : 0.6));
    const cx = x + (i - 1) * Math.max(3, Math.round(size * 0.32));
    const half = Math.max(1, Math.round(size * 0.16));
    for (let y = 0; y < height; y += 1) {
      const span = Math.min(half, y);
      for (let dx = -span - 1; dx <= span + 1; dx += 1) {
        const color = Math.abs(dx) > span ? OUTLINE : dx < 0 ? biome.ore[1] : biome.ore[0];
        b.set(cx + dx, base - height + y, color, Math.abs(dx) > span ? 1 : 0.85);
      }
    }
  }
}

function paintWoodPost(b: PixelBuffer, x: number, top: number, bottom: number): void {
  b.rect(x - 1, top, 12, bottom - top, OUTLINE);
  b.rect(x, top, 10, bottom - top, 0x7d4d33);
  b.rect(x, top, 3, bottom - top, 0xa9683f);
  for (let y = top + 9; y < bottom; y += 17) b.rect(x + 4, y, 4, 1, 0x57331f);
}

/** Ściana kopalni z belkami, kryształami, podłogą i torami. */
export function paintMineBackdrop(spec: MineBackdropSpec): PixelBuffer {
  const { biome } = spec;
  const b = new PixelBuffer(spec.width, spec.height);
  const w = b.width;
  const h = b.height;
  const ground = Math.max(1, Math.min(h - 1, Math.floor(spec.ground)));
  const lightR = (biome.light >> 16) & 255;
  const lightG = (biome.light >> 8) & 255;
  const lightB = biome.light & 255;
  const levelSeed = Math.max(1, Math.floor(Number.isFinite(spec.level) ? spec.level : 1));

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const isFloor = y >= ground;
      let color: number;
      if (isFloor) {
        const lip = y - ground < 3;
        color = lip ? biome.floor[0] : biome.floor[1];
        if (!lip && noise2(x, y * 2, 8, 17 + levelSeed * 23) > 0.68) color = biome.wall[0];
      } else {
        const stone =
          noise2(x, y * 1.5, 24, 1 + levelSeed * 17) * 0.65 +
          noise2(x, y * 1.4, 9, 2 + levelSeed * 29) * 0.35;
        color = stone < 0.42 ? biome.wall[0] : stone < 0.62 ? biome.wall[1] : biome.wall[2];
      }
      // Ciepłe koła światła wokół lamp, w widocznych stopniach jak w starych grach.
      let light = 0;
      for (const lamp of spec.lamps) {
        const near = 1 - Math.hypot(x - lamp.x, (y - lamp.y) * 1.15) / 92;
        light = Math.max(light, near);
      }
      const step = Math.max(0, Math.ceil(light * 5) / 5);
      const shade = 0.66 + step * 0.34;
      const glow = step * 0.2;
      const r = ((color >> 16) & 255) * shade * (1 - glow) + lightR * glow;
      const g = ((color >> 8) & 255) * shade * (1 - glow) + lightG * glow;
      const bl = (color & 255) * shade * (1 - glow) + lightB * glow;
      b.set(x, y, (Math.min(255, Math.round(r)) << 16) | (Math.min(255, Math.round(g)) << 8) | Math.min(255, Math.round(bl)));
    }
  }

  // Kruszec w ścianie: na złotej żyle trzykrotnie więcej złota (W-108).
  const wallOre = spec.golden ? GOLD : biome.ore;
  const wallOreCount = Math.round(w / 16) * (spec.golden ? 3 : 1);
  for (let i = 0; i < wallOreCount; i += 1) {
    const x = Math.floor(hash2(i, 5, 60 + levelSeed * 31) * w);
    const y = Math.floor(
      spec.top + 8 + hash2(i, 6, 60 + levelSeed * 37) * Math.max(1, ground - spec.top - 24),
    );
    b.rect(x - 1, y - 1, 4, 4, OUTLINE, 0.5);
    b.rect(x, y, 2, 2, wallOre[0], 0.9);
    b.set(x, y, wallOre[1]);
  }

  // Tory na podłodze.
  const rail = ground + 9;
  for (let x = 0; x < w; x += 1) {
    if (x % 9 < 4) b.rect(x, rail - 1, 1, 7, 0x7d4d33);
    b.set(x, rail, 0xb9c2d3);
    b.set(x, rail + 1, 0x6b7389);
    b.set(x, rail + 4, 0xb9c2d3);
    b.set(x, rail + 5, 0x6b7389);
  }

  // Strop: belka na całą szerokość i podpory po bokach.
  const top = Math.floor(spec.top);
  paintWoodPost(b, 2, top, ground + 2);
  paintWoodPost(b, w - 12, top, ground + 2);
  b.rect(0, top, w, 9, OUTLINE);
  b.rect(0, top + 1, w, 7, 0x7d4d33);
  b.rect(0, top + 1, w, 2, 0xb9764a);
  for (let x = 13; x < w; x += 34) b.rect(x, top + 5, 9, 1, 0x57331f);

  // Kryształy przy podłodze: małe po lewej, duże po prawej.
  paintCrystal(b, w - 26, ground + 3, 24, biome);
  paintCrystal(b, w - 46, ground + 3, 13, biome);
  paintCrystal(b, 22, ground + 3, 10, biome);

  for (const lamp of spec.lamps) {
    const x = Math.round(lamp.x);
    const y = Math.round(lamp.y);
    b.rect(x, top + 9, 1, Math.max(0, y - top - 13), 0xb9c2d3);
    b.rect(x - 4, y - 5, 9, 11, OUTLINE);
    b.rect(x - 3, y - 4, 7, 2, 0xb9764a);
    b.rect(x - 3, y - 2, 7, 6, biome.light);
    b.rect(x - 1, y - 1, 3, 4, 0xfffbe6);
    b.rect(x - 3, y + 4, 7, 1, 0xb9764a);
  }
  return b;
}
