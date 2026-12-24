import { describe, expect, it } from 'vitest';
import gameCardSource from '../src/ui/gameCard.ts?raw';
import hitAreaSource from '../src/ui/hitArea.ts?raw';
import mineScene from '../src/scenes/MineScene.ts?raw';
import { GAMES, ARENA_ART, parseWorldTrees, WORLD_TREES } from '../src/systems/gameData';
import {
  ARENA_CROWD_GROUPS,
  paintArenaBackdrop,
  paintArenaCrowd,
  parseArenaArt,
} from '../src/systems/arenaArt';
import rawArenaArt from '../src/data/arenaArt.json';
import type { ArenaArtData } from '../src/systems/types';
import { MINE_BIOMES, mineBiome, paintMineBackdrop, paintRock } from '../src/systems/mineArt';
import { PixelBuffer } from '../src/systems/pixelBuffer';
import { SUPPORTED_LANGS } from '../src/systems/i18n';
import textsData from '../src/data/texts.json';
import {
  TREE_PARTS,
  WORLD_DOORS,
  WORLD_HEIGHT,
  WORLD_TILES,
  WORLD_WIDTH,
  onMountain,
  onPath,
  paintWorldTerrain,
  shore,
} from '../src/systems/worldMapArt';
import type { WorldTreesData } from '../src/systems/types';

describe('PixelBuffer', () => {
  it('nie rysuje poza obrazem i miesza przezroczystość', () => {
    const b = new PixelBuffer(4.7, 2);
    expect(b.width).toBe(4);
    b.set(-1, 0, 0xffffff);
    b.set(4, 0, 0xffffff);
    expect(Array.from(b.data).every((v) => v === 0)).toBe(true);
    b.set(1, 1, 0x000000);
    b.set(1, 1, 0xffffff, 0.5);
    expect(b.data[(1 * 4 + 1) * 4]).toBeGreaterThan(120);
    expect(b.alphaAt(1, 1)).toBe(255);
  });
});

describe('mapa wyspy (W-104)', () => {
  it('każda gra z games.json ma na mapie wejście', () => {
    for (const game of GAMES) expect(WORLD_DOORS[game.id], game.id).toBeDefined();
  });

  it('teren wypełnia cały obraz, a kafelki mieszczą się na nim', () => {
    const terrain = paintWorldTerrain();
    for (let i = 3; i < terrain.data.length; i += 4) {
      if (terrain.data[i] !== 255) throw new Error(`dziura w pikselu ${String(i)}`);
    }
    for (const item of WORLD_TILES) {
      expect(item.tile).toBeGreaterThanOrEqual(0);
      expect(item.tile).toBeLessThan(132);
      expect(item.x).toBeGreaterThanOrEqual(0);
      expect(item.y).toBeGreaterThanOrEqual(0);
      expect(item.x + 16).toBeLessThanOrEqual(WORLD_WIDTH);
      expect(item.y + 16).toBeLessThanOrEqual(WORLD_HEIGHT);
    }
  });
});

describe('grafika kopalni (W-105)', () => {
  it('kraina zmienia się co 10 poziomów i ma nazwę w każdym języku', () => {
    expect([1, 10, 11, 20, 21, 30, 31, 99].map((level) => mineBiome(level).id)).toEqual([
      'shaft', 'shaft', 'ice', 'ice', 'lava', 'lava', 'treasury', 'treasury',
    ]);
    const texts = textsData.texts as Record<string, Record<string, string>>;
    for (const biome of MINE_BIOMES) {
      for (const lang of SUPPORTED_LANGS) {
        const name = texts[`mine.biome.${biome.id}`]?.[lang] ?? '';
        expect(name.length).toBeGreaterThan(0);
        // Press Start 2P 16 px: znak ma 16 px, a tytuł mieści się w 220 px.
        expect(name.length * 16).toBeLessThanOrEqual(220);
      }
    }
  });

  it('skała ma pełny środek pod napisem i przezroczyste rogi', () => {
    const rock = paintRock(77, 57, mineBiome(1), true, 11);
    expect(rock.alphaAt(38, 28)).toBe(255);
    for (const [x, y] of [[0, 0], [76, 0], [0, 56], [76, 56]] as const) {
      expect(rock.alphaAt(x, y)).toBe(0);
    }
  });

  it('ściana działa także przy ułamkowej szerokości ekranu telefonu', () => {
    const wall = paintMineBackdrop({
      width: 1168.6 / 3,
      height: 180,
      top: 44 / 3,
      ground: 290 / 3,
      lamps: [{ x: 58.3, y: 35.3 }],
      biome: mineBiome(21),
      level: 21,
      golden: false,
    });
    expect(wall.width).toBe(389);
    expect(wall.alphaAt(388, 179)).toBe(255);
  });

  it('wygląd skały nie zależy od tego, czy odpowiedź jest dobra', () => {
    expect(mineScene).toContain('view.setLook(this.run.level, isGoldenLevel(this.run.level, config));');
  });
});

describe('pole dotyku skał i pól gier', () => {
  it('uwzględnia przesunięcie Phasera o pół rozmiaru kontenera', () => {
    expect(hitAreaSource).toContain('setTo(width / 2, height / 2, width, height)');
    expect(gameCardSource).toContain('placeTopLeftHitArea(');
    expect(mineScene).toContain('placeTopLeftHitArea(');
  });
});

describe('tło areny (W-114)', () => {
  it('wiersze mają szerokość width i tylko znane znaki', () => {
    const raw = rawArenaArt as unknown as ArenaArtData;
    for (const row of raw.rows) {
      expect(row).toHaveLength(raw.width);
      for (const char of row) {
        expect(raw.palette[char], char).toBeDefined();
      }
    }
    const badLength = { ...raw, rows: [...raw.rows.slice(0, -1), 'abc'] } as ArenaArtData;
    expect(() => parseArenaArt(badLength)).toThrow(RangeError);
    const rows = [...raw.rows];
    rows[0] = '?'.repeat(raw.width);
    const badChar = { ...raw, rows } as ArenaArtData;
    expect(() => parseArenaArt(badChar)).toThrow(RangeError);
  });

  it('wpisy widowni wskazują istniejące koszule i wyglądy', () => {
    const raw = rawArenaArt as unknown as ArenaArtData;
    for (const [x, y, shirt, look] of raw.crowd) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(raw.width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(shirt).toBeGreaterThanOrEqual(0);
      expect(shirt).toBeLessThan(raw.shirts.length);
      expect(look).toBeGreaterThanOrEqual(0);
      expect(look).toBeLessThan(raw.looks.length);
    }
    const badShirt = {
      ...raw,
      crowd: [[15, 12, raw.shirts.length, 0]],
    } as ArenaArtData;
    expect(() => parseArenaArt(badShirt)).toThrow(RangeError);
    const badLook = {
      ...raw,
      crowd: [[15, 12, 0, raw.looks.length]],
    } as ArenaArtData;
    expect(() => parseArenaArt(badLook)).toThrow(RangeError);
  });

  it('obraz 960×540, 1168×540 i 960×720 nie ma dziur', () => {
    expect(ARENA_ART.rows.length).toBeGreaterThan(0);
    for (const [width, height] of [[960, 540], [1168, 540], [960, 720]] as const) {
      const image = paintArenaBackdrop(ARENA_ART, width, height);
      expect(image.width).toBe(Math.ceil(width / 3));
      expect(image.height).toBe(Math.ceil(height / 3));
      for (let i = 3; i < image.data.length; i += 4) {
        if (image.data[i] !== 255) {
          throw new Error(`dziura w pikselu ${String(i)} (${String(width)}×${String(height)})`);
        }
      }
    }
  });

  it('widownia ma trzy grupy, a każda rysuje ludzi w swoim kolorze', () => {
    expect(ARENA_CROWD_GROUPS).toBe(3);
    const width = 960;
    const height = 540;
    const painted = Array.from({ length: ARENA_CROWD_GROUPS }, (_unused, group) =>
      paintArenaCrowd(ARENA_ART, width, height, group),
    );
    // Każda grupa ma czyjś kolor koszuli i puste tło poza ludźmi.
    for (let group = 0; group < ARENA_CROWD_GROUPS; group += 1) {
      const image = painted[group]!;
      const hasShirt = ARENA_ART.shirts.some((color) => {
        const r = (color >> 16) & 255;
        const g = (color >> 8) & 255;
        const b = color & 255;
        for (let i = 0; i < image.data.length; i += 4) {
          if (
            image.data[i + 3] === 255 &&
            image.data[i] === r &&
            image.data[i + 1] === g &&
            image.data[i + 2] === b
          ) {
            return true;
          }
        }
        return false;
      });
      expect(hasShirt, `grupa ${String(group)}`).toBe(true);
      expect(image.alphaAt(image.width - 1, image.height - 1)).toBe(0);
    }
  });
});

describe('drzewa na mapie głównej (W-113)', () => {
  const rectsIntersect = (
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number },
  ): boolean =>
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;

  it('każde drzewo ma koronę i pień, a zły rodzaj jest odrzucany', () => {
    expect(WORLD_TREES.length).toBeGreaterThan(0);
    for (const tree of WORLD_TREES) {
      const parts = TREE_PARTS[tree.kind];
      expect(parts, tree.kind).toBeDefined();
      expect(parts.crown.rowCount).toBeGreaterThan(0);
      expect(parts.trunk.rowCount).toBeGreaterThan(0);
    }
    const treeTileCount = WORLD_TILES.filter((item) => item.firstRow !== undefined).length;
    expect(treeTileCount).toBe(WORLD_TREES.length * 2);
    const bad = { version: 1, trees: [['pine', 10, 10]] } as unknown as WorldTreesData;
    expect(() => parseWorldTrees(bad)).toThrow(RangeError);
  });

  it('stopa każdego drzewa stoi na dozwolonym miejscu', () => {
    const railX = WORLD_DOORS['mine']!.x;
    const nonTreeTiles = WORLD_TILES.filter((item) => item.firstRow === undefined);
    for (const tree of WORLD_TREES) {
      const label = `${tree.kind} (${tree.x}, ${tree.y})`;
      for (const dx of [4, 8, 12]) {
        const px = tree.x + dx;
        expect(shore(px, tree.y), `${label} trawa`).toBeGreaterThanOrEqual(9);
        expect(onPath(px, tree.y), `${label} droga`).toBe(false);
        expect(
          px >= railX - 8 && px <= railX + 8 && tree.y >= 138 && tree.y <= 199,
          `${label} tory`,
        ).toBe(false);
        expect(px >= 368 && px <= 413 && tree.y >= 164 && tree.y <= 174, `${label} pomost`).toBe(
          false,
        );
        for (const tile of nonTreeTiles) {
          expect(
            rectsIntersect(
              { x: px, y: tree.y, width: 1, height: 1 },
              { x: tile.x, y: tile.y, width: 16, height: 16 },
            ),
            `${label} na kaflu (${tile.x}, ${tile.y})`,
          ).toBe(false);
        }
      }
      expect(onMountain(tree.x + 8, tree.y), `${label} góra`).toBe(false);
    }
  });

  it('bliższe drzewo nie zasłania pnia dalszego', () => {
    const byFoot = [...WORLD_TREES].sort((a, b) => a.y - b.y);
    for (let i = 0; i < byFoot.length; i += 1) {
      const far = byFoot[i]!;
      const farTrunk = TREE_PARTS[far.kind].trunk;
      const stem = {
        x: far.x + 5,
        y: far.y + farTrunk.offsetY + farTrunk.rowCount - 3,
        width: 6,
        height: 3,
      };
      for (let j = i + 1; j < byFoot.length; j += 1) {
        const near = byFoot[j]!;
        if (near.y <= far.y) continue;
        const parts = TREE_PARTS[near.kind];
        const nearCrown = {
          x: near.x,
          y: near.y + parts.crown.offsetY + 1,
          width: 16,
          height: parts.crown.rowCount - 1,
        };
        const nearTrunk = {
          x: near.x,
          y: near.y + parts.trunk.offsetY,
          width: 16,
          height: parts.trunk.rowCount,
        };
        const label = `${near.kind} (${near.x}, ${near.y}) zasłania pień ${far.kind} (${far.x}, ${far.y})`;
        expect(rectsIntersect(nearCrown, stem), label).toBe(false);
        expect(rectsIntersect(nearTrunk, stem), label).toBe(false);
      }
    }
  });
});
