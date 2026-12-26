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

export const WORLD_WIDTH = 792;
export const WORLD_HEIGHT = 270;
/** Środek lądu; za prawym brzegiem jest już tylko morze i przystań. */
export const WORLD_CENTER_X = 326;
/** Droga z placu na południe, między kuźnią i bazarem. */
const SOUTH_PATH_X = 379;
/** Wiersz grafiki, który wypada na górnej krawędzi pól gier. */
export const WORLD_ANCHOR_Y = 80;
/** Linia ziemi: stopy bohatera, brama areny i wejście do kopalni. */
export const WORLD_GROUND_Y = 143;

/** Wejścia do miejsc: tu podchodzi bohater po wybraniu gry. */
export const WORLD_DOORS: Readonly<Record<string, { x: number; y: number }>> = {
  arena: { x: 109, y: WORLD_GROUND_Y },
  school: { x: 214, y: WORLD_GROUND_Y },
  forge: { x: 320, y: WORLD_GROUND_Y },
  bazaar: { x: 426, y: WORLD_GROUND_Y },
  mine: { x: 543, y: WORLD_GROUND_Y },
  harbour: { x: 648, y: WORLD_GROUND_Y },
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
const ARENA_X = 61;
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

const SCHOOL_X = 166;
const SCHOOL_Y = 79;

/** Szkoła między areną i kuźnią (W-155): niebieski dach, kamienna ściana i podwójne drzwi. */
function schoolTiles(): WorldTile[] {
  const rows = [
    [48, 49, 49, 49, 49, 50],
    [60, 61, 61, 61, 61, 62],
    [76, 77, 77, 77, 77, 79],
    [88, 88, 90, 91, 88, 88],
  ];
  return rows.flatMap((row, r) =>
    row.map((tile, c) => ({
      sheet: 'town' as const,
      tile,
      x: SCHOOL_X + c * 16,
      y: SCHOOL_Y + r * 16,
    })),
  );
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

const DETAILS: readonly WorldTile[] = [
  { sheet: 'town', tile: 83, x: 478, y: 124 },
  { sheet: 'town', tile: 57, x: 38, y: 134 },
  { sheet: 'town', tile: 29, x: 160, y: 104 },
  { sheet: 'dungeon', tile: 82, x: 464, y: 130 },
];

/** Kafelki w kolejności rysowania: od najdalszych (góra) do najbliższych. */
export const WORLD_TILES: readonly WorldTile[] = [
  ...arenaTiles(),
  ...treeTiles(),
  ...schoolTiles(),
  ...DETAILS,
];

/** Odległość od brzegu: dodatnia = ląd, ujemna = morze (mniej więcej w pikselach). */
export function shore(x: number, y: number): number {
  // Środkowa część wyspy ma prosty brzeg, zaokrąglone są tylko końce.
  const dx = Math.max(0, Math.abs(x - WORLD_CENTER_X) - 53) / 253;
  const dy = Math.abs(y - 130) / 98;
  const round = Math.pow(Math.pow(dx, 3) + Math.pow(dy, 3), 1 / 3);
  return (1 - round) * 98 + (noise2(x, y, 26, 5) - 0.5) * 22 + (noise2(x, y, 7, 6) - 0.5) * 5;
}

export function onPath(x: number, y: number): boolean {
  const wobble = Math.round((noise2(x, y, 9, 11) - 0.5) * 4);
  const main = y >= 139 + wobble && y <= 152 + wobble && x > 40 && x < 624;
  const south = Math.abs(x - SOUTH_PATH_X + wobble) <= 6 && y >= 145 && y <= 214;
  return main || south;
}

/** Szczyty gór: środek, wysokość i połowa szerokości podstawy. */
const PEAKS: ReadonlyArray<readonly [number, number, number]> = [
  [508, 58, 30],
  [582, 54, 26],
  [546, 94, 46],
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
  [522, 112, 0xffd166],
  [569, 104, 0x78c8f0],
  [578, 124, 0xffd166],
  [505, 122, 0xe4572e],
  [552, 86, 0x78c8f0],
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

/** Pomost przystani na prawym brzegu: od plaży po otwarte morze (W-144). */
export const HARBOUR_PIER = { x: 616, y: 139, width: 86, height: 12 } as const;

/** Przystań: pomost na palach i chata rybacka z czerwonym dachem. */
function paintHarbour(b: PixelBuffer): void {
  const { x: left, y: top, width, height } = HARBOUR_PIER;
  for (const x of [left + 14, left + 34, left + 56, left + 78]) {
    b.rect(x, top + height, 4, 12, OUTLINE);
    b.rect(x + 1, top + height, 2, 11, 0x8a5a36);
  }
  b.rect(left - 1, top - 1, width + 2, height + 3, OUTLINE);
  for (let x = 0; x < width; x += 1) {
    b.rect(left + x, top, 1, height, x % 7 === 0 ? 0x7a4a2e : 0xb97a4a);
    b.set(left + x, top, 0xe0a067);
  }
  b.rect(left, top + height, width, 2, 0x6a4028);

  const house = left + 10;
  const floor = top + 1;
  b.rect(house, floor - 36, 44, 37, OUTLINE);
  b.rect(house + 1, floor - 35, 42, 35, 0xb56c42);
  for (let y = floor - 31; y < floor; y += 5) b.rect(house + 1, y, 42, 1, 0x8a4a2c);
  for (let row = 0; row < 17; row += 1) {
    const inset = 16 - row;
    const y = floor - 51 + row;
    const outline = row === 0 || row === 16;
    b.rect(house - 6 + inset, y, 56 - inset * 2, 1, OUTLINE);
    if (outline) continue;
    b.rect(house - 5 + inset, y, 54 - inset * 2, 1, row % 4 === 0 ? 0xa83a20 : 0xe4572e);
  }
  b.rect(house + 15, floor - 22, 14, 22, OUTLINE);
  b.rect(house + 17, floor - 20, 10, 20, 0x6a4028);
  b.set(house + 25, floor - 10, 0xffd166);
  b.rect(house + 4, floor - 24, 8, 9, OUTLINE);
  b.rect(house + 5, floor - 23, 6, 7, 0x7cc8ff);
  b.rect(house + 32, floor - 24, 8, 9, OUTLINE);
  b.rect(house + 33, floor - 23, 6, 7, 0xffd166);
  // Beczka z rybami na końcu pomostu.
  b.rect(left + width - 12, top - 9, 10, 11, OUTLINE);
  b.rect(left + width - 11, top - 8, 8, 9, 0x8a5a36);
  b.rect(left + width - 11, top - 5, 8, 1, 0xc3cbdc);
  b.rect(left + width - 10, top - 10, 3, 2, 0x8fa6c4);
  b.rect(left + width - 6, top - 11, 3, 3, 0xff9a3d);
}

/** Bazar między kuźnią i kopalnią (W-150): dwa małe stragany i duży na środku. */
export const BAZAAR_STALLS: ReadonlyArray<readonly [number, number, number]> = [
  [388, 104, 0x5aa9e6],
  [442, 104, 0x4fb559],
  [406, 122, 0xe4572e],
];

function paintStall(b: PixelBuffer, x: number, y: number, color: number, wide: boolean): void {
  const width = wide ? 42 : 28;
  const height = wide ? 21 : 18;
  // Słupki, lada z towarami i pasiasty daszek.
  for (const post of [x + 1, x + width - 4]) {
    b.rect(post - 1, y - height, 5, height, OUTLINE);
    b.rect(post, y - height, 3, height - 1, 0xa9683f);
  }
  b.rect(x - 1, y - 9, width + 2, 10, OUTLINE);
  b.rect(x, y - 8, width, 8, 0xb97a4a);
  b.rect(x, y - 8, width, 2, 0xe0a067);
  const goods = [0xe4572e, 0xffd166, 0x8ef0b0, 0xa064d8, 0xff9a3d, 0x5aa9e6];
  for (let at = 0; at * 5 + 6 < width; at += 1) {
    b.rect(x + 3 + at * 5, y - 12, 4, 4, OUTLINE);
    b.rect(x + 4 + at * 5, y - 11, 2, 3, goods[at % goods.length]!);
  }
  const top = y - height - 10;
  b.rect(x - 4, top - 1, width + 8, 12, OUTLINE);
  for (let px = 0; px < width + 6; px += 1) {
    const stripe = Math.floor(px / 6) % 2 === 0;
    b.rect(x - 3 + px, top, 1, 10, stripe ? color : 0xfff6e4);
    b.set(x - 3 + px, top + 9, stripe ? 0x7a2a22 : 0xd9cdb8);
  }
}

function paintBazaar(b: PixelBuffer): void {
  BAZAAR_STALLS.forEach(([x, y, color], index) =>
    paintStall(b, x, y, color, index === BAZAAR_STALLS.length - 1),
  );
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
  paintHarbour(b);
  paintBazaar(b);
  return b;
}
