import { describe, expect, it } from 'vitest';
import { MINE_ROOMS } from '../src/systems/gameData';
import {
  mineBiome,
  mineRoomForLevel,
  nextMineBiome,
  paintMineBackdrop,
  paintMineRoom,
  paintRock,
  parseMineRooms,
} from '../src/systems/mineArt';
import { PixelBuffer } from '../src/systems/pixelBuffer';
import type { MineRoomsData } from '../src/systems/types';

describe('komory kopalni (W-108)', () => {
  it('każda cyfra 0–9 ma komorę', () => {
    const digits = MINE_ROOMS.rooms.map((room) => room.levelDigit).sort((a, b) => a - b);
    expect(digits).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const digit of digits) {
      expect(mineRoomForLevel(MINE_ROOMS, 10 + digit).levelDigit).toBe(digit);
    }
    expect(mineRoomForLevel(MINE_ROOMS, 1).id).toBe('crates');
    expect(mineRoomForLevel(MINE_ROOMS, 10).id).toBe('gate');
    expect(mineRoomForLevel(MINE_ROOMS, 99).id).toBe('crystals');
  });

  it('wiersze mają równą długość i tylko znane znaki', () => {
    const known = new Set([
      '.',
      ...Object.keys(MINE_ROOMS.palette),
      ...Object.keys(MINE_ROOMS.biomePalette),
    ]);
    for (const room of MINE_ROOMS.rooms) {
      expect(room.rows, room.id).toHaveLength(MINE_ROOMS.height);
      for (const row of room.rows) {
        expect(row.length, room.id).toBe(MINE_ROOMS.width);
        for (const char of row) expect(known.has(char), `${room.id}: ${char}`).toBe(true);
      }
    }
  });

  it('obrazki dla poziomów 1, 10, 31 i 99 powstają bez błędu', () => {
    for (const level of [1, 10, 31, 99]) {
      const room = mineRoomForLevel(MINE_ROOMS, level);
      const image = paintMineRoom(MINE_ROOMS, room, mineBiome(level), nextMineBiome(level));
      expect(image.width).toBe(76);
      expect(image.height).toBe(58);
      expect(Array.from(image.data).some((value) => value !== 0)).toBe(true);
    }
  });

  it('zły plik komór jest odrzucany przy wczytaniu', () => {
    const raw = {
      version: 1,
      width: 2,
      height: 1,
      palette: { O: '#000000' },
      biomePalette: { L: 'rock.0' },
      rooms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => ({
        id: `r${String(digit)}`,
        levelDigit: digit,
        rows: ['OO'],
      })),
    } as MineRoomsData;
    expect(() => parseMineRooms(raw)).not.toThrow();
    raw.rooms[0]!.rows = ['OX'];
    expect(() => parseMineRooms(raw)).toThrow(/nieznany znak/);
  });

  it('skały i ściana zależą od poziomu, a na złotej żyle jest więcej złota', () => {
    const biome = mineBiome(1);
    const rockA = paintRock(60, 44, biome, false, 11, 1);
    const rockB = paintRock(60, 44, biome, false, 11, 2);
    const rockA2 = paintRock(60, 44, biome, false, 11, 1);
    expect(Array.from(rockA.data)).toEqual(Array.from(rockA2.data));
    expect(Array.from(rockA.data)).not.toEqual(Array.from(rockB.data));

    const wallAt = (level: number, golden: boolean): PixelBuffer =>
      paintMineBackdrop({
        width: 160,
        height: 120,
        top: 15,
        ground: 95,
        lamps: [],
        biome,
        level,
        golden,
      });
    const wall1 = wallAt(1, false);
    const wall2 = wallAt(2, false);
    expect(Array.from(wall1.data)).not.toEqual(Array.from(wall2.data));

    const countGold = (buffer: PixelBuffer): number => {
      let count = 0;
      for (let i = 0; i < buffer.data.length; i += 4) {
        const color =
          ((buffer.data[i] ?? 0) << 16) |
          ((buffer.data[i + 1] ?? 0) << 8) |
          (buffer.data[i + 2] ?? 0);
        if (color === 0xffd166 || color === 0xfff6d0) count += 1;
      }
      return count;
    };
    const plain = countGold(wallAt(5, false));
    const golden = countGold(wallAt(5, true));
    expect(golden).toBeGreaterThan(plain * 2);
  });
});
