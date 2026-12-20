import { describe, expect, it } from 'vitest';
import rawEnemies from '../src/data/enemies.json';
import { MAX_ENEMY_HP, MIN_ENEMY_HP, parseEnemies } from '../src/systems/enemies';
import type { EnemiesData } from '../src/systems/types';

const enemiesData = rawEnemies as unknown as EnemiesData;
const enemies = parseEnemies(enemiesData);

/** Wszystkie grafiki z paczki — import `?url` wywali się, gdy pliku brak. */
const sprites = import.meta.glob('../public/assets/kenney-tiny-dungeon/Tiles/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

describe('enemies.json', () => {
  it('ma 5 wrogów z unikalnym id', () => {
    expect(enemies).toHaveLength(5);
    expect(new Set(enemies.map((enemy) => enemy.id)).size).toBe(5);
  });

  it('każdy wróg ma nazwę po polsku i grafikę z paczki', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.name.trim() === '') problems.push(`${enemy.id}: pusta nazwa`);
      if (!enemy.sprite.startsWith('kenney-tiny-dungeon/Tiles/tile_')) {
        problems.push(`${enemy.id}: grafika nie z paczki Tiny Dungeon (${enemy.sprite})`);
      }
      if (sprites[`../public/assets/${enemy.sprite}`] === undefined) {
        problems.push(`${enemy.id}: brak pliku ${enemy.sprite}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('życie rośnie od 1 do 4 i mieści się w zakresie', () => {
    const hp = enemies.map((enemy) => enemy.hp);

    expect(hp[0]).toBe(MIN_ENEMY_HP);
    expect(hp[hp.length - 1]).toBe(MAX_ENEMY_HP);
    for (let i = 1; i < hp.length; i += 1) {
      expect(hp[i]!).toBeGreaterThanOrEqual(hp[i - 1]!);
    }
    for (const value of hp) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(MIN_ENEMY_HP);
      expect(value).toBeLessThanOrEqual(MAX_ENEMY_HP);
    }
  });
});

describe('parseEnemies', () => {
  it('odrzuca pustą listę', () => {
    expect(() => parseEnemies({ version: 1, enemies: [] })).toThrow(RangeError);
  });

  it('odrzuca powtórzone id', () => {
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [
          { id: 'slime', name: 'Śluz', sprite: 'a.png', hp: 1 },
          { id: 'slime', name: 'Śluz 2', sprite: 'b.png', hp: 2 },
        ],
      }),
    ).toThrow(/powtórzone id/);
  });

  it('odrzuca życie spoza 1–4', () => {
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ id: 'x', name: 'X', sprite: 'a.png', hp: 0 }] }),
    ).toThrow(RangeError);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ id: 'x', name: 'X', sprite: 'a.png', hp: 5 }] }),
    ).toThrow(RangeError);
  });

  it('odrzuca wpis bez nazwy albo grafiki', () => {
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ id: 'x', name: ' ', sprite: 'a.png', hp: 1 }] }),
    ).toThrow(RangeError);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ id: 'x', name: 'X', sprite: '', hp: 1 }] }),
    ).toThrow(RangeError);
  });
});
