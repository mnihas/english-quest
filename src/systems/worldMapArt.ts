/**
 * Wyspa w tle ekranu wyboru gry (W-104). Teren rysujemy w kodzie, a budynki,
 * drzewa i postacie to kafelki Kenney (CC0) ułożone według listy `WORLD_TILES`.
 * Wszystkie współrzędne są w „dużych” pikselach grafiki (x3 na ekranie).
 */
import { WORLD_TREES } from './gameData';
import { PixelBuffer, hash2, noise2 } from './pixelBuffer';
import type { WorldTreeKind } from './types';

export const SEA_COLOR = 0x2f6f9f;
const OUTLINE = 0x3f2631;

export const WORLD_WIDTH = 440;
export const WORLD_HEIGHT = 270;
export const WORLD_CENTER_X = WORLD_WIDTH / 2;
/** Wiersz grafiki, który wypada na górnej krawędzi pól gier. */
export const WORLD_ANCHOR_Y = 80;
/** Linia ziemi: stopy bohatera, brama areny i wejście do kopalni. */
export const WORLD_GROUND_Y = 143;

/** Wejścia do miejsc: tu podchodzi bohater po wybraniu gry. */
export const WORLD_DOORS: Readonly<Record<string, { x: number; y: number }>> = {
  arena: { x: 157, y: WORLD_GROUND_Y },
  mine: { x: 283, y: WORLD_GROUND_Y },
};

export interface WorldTile {
  sheet: 'town' | 'dungeon';
  tile: number;
  x: number;
  y: number;
  /** Pierwszy wiersz kafelka (0–15), gdy rysujemy tylko część kafelka (W-113). */
  firstRow?: number;
  /** Ile wierszy kafelka rysować (domyślnie cały kafelek: 16). */
  rowCount?: number;
}

/** Część drzewa: kafelek Tiny Town, wiersze od–do włącznie i przesunięcie y od stopy. */
export interface TreePart {
  tile: number;
  firstRow: number;
  rowCount: number;
  offsetY: number;
}

/** Korona i dół z pniem dla każdego rodzaju drzewa (tabela w UI.md 5.1, W-113). */
export const TREE_PARTS: Readonly<Record<WorldTreeKind, { crown: TreePart; trunk: TreePart }>> = {
  tallGreen: {
    crown: { tile: 4, firstRow: 0, rowCount: 16, offsetY: -31 },
    trunk: { tile: 16, firstRow: 0, rowCount: 15, offsetY: -15 },
  },
  tallGold: {
    crown: { tile: 3, firstRow: 0, rowCount: 16, offsetY: -31 },
    trunk: { tile: 15, firstRow: 0, rowCount: 15, offsetY: -15 },
  },
  smallGreen: {
    crown: { tile: 28, firstRow: 0, rowCount: 16, offsetY: -19 },
    trunk: { tile: 16, firstRow: 12, rowCount: 3, offsetY: -3 },
  },
  smallGold: {
    crown: { tile: 27, firstRow: 0, rowCount: 16, offsetY: -19 },
    trunk: { tile: 16, firstRow: 12, rowCount: 3, offsetY: -3 },
  },
  round: {
    crown: { tile: 5, firstRow: 0, rowCount: 16, offsetY: -19 },
    trunk: { tile: 16, firstRow: 11, rowCount: 4, offsetY: -4 },
  },
};

function treeTiles(): WorldTile[] {
  return [...WORLD_TREES]
    .sort((a, b) => a.y - b.y)
    .flatMap(({ kind, x, y }) => {
      const { crown, trunk } = TREE_PARTS[kind];
      return ([crown, trunk] as const).map((part) => ({
        sheet: 'town' as const,
        tile: part.tile,
        x,
        y: y + part.offsetY,
        firstRow: part.firstRow,
        rowCount: part.rowCount,
      }));
    });
}

const CROWD_COLORS = [0xe4572e, 0xf2c14e, 0x5aa9e6, 0x8ef0b0] as const;
const ARENA_X = 109;
const ARENA_Y = 64;
/** Środek piasku na arenie — tu stoją zawodnicy. */
export const ARENA_SAND = { x: ARENA_X + 48, y: ARENA_Y + 40 };

function arenaTiles(): WorldTile[] {
  const rows: Array<Array<number | null>> = [
    [96, 97, 97, 97, 97, 98],
    [108, null, null, null, null, 110],
    [108, null, null, null, null, 110],
    [126, 126, 111, 112, 126, 126],
    [126, 125, 123, 124, 125, 126],
  ];
  const tiles: WorldTile[] = [];
  rows.forEach((row, r) => {
    row.forEach((tile, c) => {
      if (tile !== null) {
        tiles.push({ sheet: 'town', tile, x: ARENA_X + c * 16, y: ARENA_Y + r * 16 });
      }
    });
  });
  for (const c of [1, 4]) {
    tiles.push({ sheet: 'dungeon', tile: 29, x: ARENA_X + c * 16, y: ARENA_Y + 48 });
  }
  return tiles;
}

/** Widzowie na kamiennych trybunach: x, y, kolor koszuli. */
export const ARENA_CROWD: ReadonlyArray<readonly [number, number, number]> = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(
    (i) => [ARENA_X + 13 + i * 9, ARENA_Y + 12, CROWD_COLORS[i % 4]!] as const,
  ),
  ...[0, 1, 2].flatMap((i) => [
    [ARENA_X + 9, ARENA_Y + 23 + i * 9, CROWD_COLORS[(i + 1) % 4]!] as const,
    [ARENA_X + 87, ARENA_Y + 23 + i * 9, CROWD_COLORS[(i + 2) % 4]!] as const,
  ]),
];

function houseTiles(x: number, y: number, red: boolean): WorldTile[] {
  const roof = red ? 52 : 48;
  const wall = red ? 72 : 76;
  const door = red ? 85 : 89;
  const rows = [
    [roof, roof + 1, roof + 2],
    [roof + 12, red ? 67 : 63, roof + 14],
    [wall, door, wall + 3],
  ];
  return rows.flatMap((row, r) =>
    row.map((tile, c) => ({ sheet: 'town' as const, tile, x: x + c * 16, y: y + r * 16 })),
  );
}

const DETAILS: readonly WorldTile[] = [
  { sheet: 'town', tile: 83, x: 228, y: 120 },
  { sheet: 'town', tile: 104, x: 92, y: 126 },
  { sheet: 'town', tile: 57, x: 60, y: 140 },
  { sheet: 'town', tile: 29, x: 206, y: 104 },
  { sheet: 'town', tile: 106, x: 346, y: 130 },
  { sheet: 'dungeon', tile: 82, x: 326, y: 128 },
];

/** Kafelki w kolejności rysowania: od najdalszych (góra) do najbliższych. */
export const WORLD_TILES: readonly WorldTile[] = [
  ...arenaTiles(),
  ...houseTiles(44, 88, true),
  ...houseTiles(352, 112, false),
  ...treeTiles(),
  ...DETAILS,
];

/** Odległość od brzegu: dodatnia = ląd, ujemna = morze (mniej więcej w pikselach). */
export function shore(x: number, y: number): number {
  const dx = Math.abs(x - WORLD_CENTER_X) / 184;
  const dy = Math.abs(y - 130) / 98;
  const round = Math.pow(Math.pow(dx, 3) + Math.pow(dy, 3), 1 / 3);
  return (1 - round) * 98 + (noise2(x, y, 26, 5) - 0.5) * 22 + (noise2(x, y, 7, 6) - 0.5) * 5;
}

export function onPath(x: number, y: number): boolean {
  const wobble = Math.round((noise2(x, y, 9, 11) - 0.5) * 4);
  const main = y >= 139 + wobble && y <= 152 + wobble && x > 66 && x < 372;
  const south = Math.abs(x - WORLD_CENTER_X + wobble) <= 6 && y >= 145 && y <= 214;
  return main || south;
}

/** Szczyty gór: środek, wysokość i połowa szerokości podstawy. */
const PEAKS: ReadonlyArray<readonly [number, number, number]> = [
  [252, 58, 34],
  [326, 62, 36],
  [286, 94, 50],
];
const MOUNTAIN_BASE = 140;

function peakTop(cx: number, height: number, half: number, x: number): number {
  const t = Math.abs(x - cx) / half;
  const rough = (noise2(x, cx, 6, 21) - 0.5) * 9 * Math.min(1, t * 4);
  return Math.round(MOUNTAIN_BASE - height * (1 - Math.pow(t, 1.15)) + rough);
}

/** Czy punkt leży na pomalowanej górze (test drzew, W-113). */
export function onMountain(x: number, y: number): boolean {
  if (y >= MOUNTAIN_BASE) return false;
  for (const [cx, height, half] of PEAKS) {
    if (Math.abs(x - cx) > half) continue;
    if (y >= peakTop(cx, height, half, x)) return true;
  }
  return false;
}

function paintMountains(b: PixelBuffer): void {
  for (const [cx, height, half] of PEAKS) {
    for (let x = cx - half; x <= cx + half; x += 1) {
      const top = peakTop(cx, height, half, x);
      const ridge = cx + Math.round((noise2(cx, x, 9, 3) - 0.5) * 4);
      for (let y = top; y < MOUNTAIN_BASE; y += 1) {
        if (y <= top + 1) {
          b.set(x, y, OUTLINE);
          continue;
        }
        const bend = ridge + Math.round((noise2(y, cx, 10, 9) - 0.5) * 16);
        const lit = x < bend;
        const depth = (y - (MOUNTAIN_BASE - height)) / height;
        const snowLine = 0.24 + (noise2(x, 0, 5, 13) - 0.5) * 0.18;
        let color = lit ? 0x9aa3bd : 0x6d7492;
        if (depth < snowLine) color = lit ? 0xf4f7ff : 0xc3d0ea;
        else if (noise2(x + y, y - x, 11, 31) > 0.66) color = lit ? 0x858eab : 0x5b6180;
        else if (hash2(x, y, 4) > 0.965) color = lit ? 0xb7c0d6 : 0x828aa8;
        b.set(x, y, color);
      }
    }
  }
  // Żyły rudy błyszczące w skale zachęcają, żeby zajrzeć do środka.
  for (const [x, y, color] of ORE_SPOTS) {
    b.rect(x - 1, y - 1, 5, 4, 0x4a4f6b);
    b.rect(x, y, 3, 2, color);
    b.set(x, y, 0xffffff);
  }
}

/** Kruszce w górze (x, y, kolor); w tych miejscach gra pokazuje błyski. */
export const ORE_SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [262, 112, 0xffd166],
  [309, 104, 0x78c8f0],
  [318, 124, 0xffd166],
  [245, 122, 0xe4572e],
  [292, 86, 0x78c8f0],
];

function paintMineEntrance(b: PixelBuffer): void {
  const { x } = WORLD_DOORS['mine']!;
  const left = x - 15;
  const top = MOUNTAIN_BASE - 29;
  b.rect(left - 3, top - 3, 37, 33, OUTLINE);
  // Wnętrze: ciemne na górze, ciepłe światło lampy przy ziemi.
  for (let y = 0; y < 27; y += 1) {
    for (let px = 0; px < 23; px += 1) {
      const warm = Math.max(0, 1 - Math.hypot((px - 11) / 11, (y - 21) / 18));
      const step = Math.round(warm * 5) / 5;
      const r = 0x1c + (0xf0 - 0x1c) * step;
      const g = 0x12 + (0x96 - 0x12) * step;
      const blue = 0x1c + (0x3c - 0x1c) * step;
      b.set(left + 4 + px, top + 3 + y, (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(blue));
    }
  }
  for (const beam of [left - 1, left + 27]) {
    b.rect(beam, top, 5, 30, 0xa9683f);
    b.rect(beam, top, 2, 30, 0xd48f56);
  }
  b.rect(left - 4, top - 4, 39, 7, OUTLINE);
  b.rect(left - 3, top - 3, 37, 5, 0xa9683f);
  b.rect(left - 3, top - 3, 37, 2, 0xe0a067);
}

function paintRails(b: PixelBuffer): void {
  const { x } = WORLD_DOORS['mine']!;
  for (let y = 138; y < 200; y += 1) {
    if (y % 4 === 0) b.rect(x - 8, y, 16, 2, 0x7a4a2e);
    b.rect(x - 6, y, 2, 1, 0xd5dcea);
    b.rect(x + 4, y, 2, 1, 0xd5dcea);
  }
}

function paintPier(b: PixelBuffer): void {
  for (let i = 0; i < 46; i += 1) {
    const x = 368 + i;
    b.rect(x, 164, 1, 10, i % 5 === 0 ? 0x7a4a2e : 0xb97a4a);
    b.set(x, 164, 0xe0a067);
    b.set(x, 174, OUTLINE);
  }
  for (const x of [384, 398, 411]) b.rect(x, 173, 3, 7, 0x7a4a2e);
}

/** Cały teren wyspy: morze, plaża, trawa, drogi, góry, wejście i tory. */
export function paintWorldTerrain(): PixelBuffer {
  const b = new PixelBuffer(WORLD_WIDTH, WORLD_HEIGHT);
  for (let y = 0; y < WORLD_HEIGHT; y += 1) {
    for (let x = 0; x < WORLD_WIDTH; x += 1) {
      const land = shore(x, y);
      let color: number;
      if (land < -12) {
        color = SEA_COLOR;
      } else if (land < -5) {
        color = 0x3f8dbb;
      } else if (land < -1.5) {
        color = 0x63b4d6;
      } else if (land < 0) {
        color = 0xd9f3fb;
      } else if (land < 6) {
        color = hash2(x, y, 8) > 0.94 ? 0xd9b27a : 0xf0cf92;
      } else {
        const patch = noise2(x, y, 22, 2);
        color = patch > 0.62 ? 0x8fcc66 : 0xa0d873;
        if (hash2(x, y, 1) > 0.975) color = 0x7dbb58;
        if (onPath(x, y)) {
          color = hash2(x, y, 3) > 0.95 ? 0xd08a58 : 0xeaa56c;
          if (!onPath(x, y - 1) || !onPath(x, y + 1)) color = 0xc98654;
        }
      }
      b.set(x, y, color);
    }
  }
  // Kwiatki na łąkach.
  for (let i = 0; i < 90; i += 1) {
    const x = Math.floor(hash2(i, 1, 40) * WORLD_WIDTH);
    const y = Math.floor(hash2(i, 2, 40) * WORLD_HEIGHT);
    if (shore(x, y) < 12 || onPath(x, y) || onPath(x, y + 2)) continue;
    const petal = i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xffd166 : 0xff9aa8;
    b.set(x - 1, y, petal);
    b.set(x + 1, y, petal);
    b.set(x, y - 1, petal);
    b.set(x, y + 1, petal);
    b.set(x, y, 0xf08a2c);
  }
  paintMountains(b);
  paintRails(b);
  paintMineEntrance(b);
  // Piasek areny pod kafelkami murów i ciemna brama.
  for (let y = 0; y < 48; y += 1) {
    for (let x = 0; x < 80; x += 1) {
      const speck = hash2(x, y, 77);
      b.set(ARENA_X + 8 + x, ARENA_Y + 12 + y, speck > 0.96 ? 0xc98654 : y < 6 ? 0xc98654 : 0xf0b57a);
    }
  }
  b.rect(ARENA_X + 32, ARENA_Y + 48, 32, 32, 0x241a2c);
  paintPier(b);
  return b;
}
