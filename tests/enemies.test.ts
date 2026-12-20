import { describe, expect, it } from 'vitest';
import rawEnemies from '../src/data/enemies.json';
import { MAX_ENEMY_HP, MIN_ENEMY_HP, parseEnemies, pickEnemyCry } from '../src/systems/enemies';
import { createRng } from '../src/systems/rng';
import type { EnemiesData, Enemy } from '../src/systems/types';

const enemiesData = rawEnemies as unknown as EnemiesData;
const enemies = parseEnemies(enemiesData);

/** Minimalny poprawny wróg do testów sprawdzania danych. */
function rawEnemy(id: string, hp: number, name = id): Enemy {
  return {
    id,
    name,
    sprite: 'kenney-tiny-dungeon/Tiles/tile_0108.png',
    hp,
    voicePitch: 1,
    voiceRate: 1,
    cries: ['Ugh!'],
  };
}

/** Wszystkie grafiki z paczki — import `?url` wywali się, gdy pliku brak. */
const sprites = import.meta.glob('../public/assets/kenney-tiny-dungeon/Tiles/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

describe('enemies.json', () => {
  it('ma 6 wrogów z unikalnym id', () => {
    expect(enemies).toHaveLength(6);
    expect(new Set(enemies.map((enemy) => enemy.id)).size).toBe(6);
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

  it('każdy wróg ma 5 krótkich okrzyków po angielsku', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.cries.length !== 5) {
        problems.push(`${enemy.id}: ${String(enemy.cries.length)} okrzyków zamiast 5`);
      }
      for (const cry of enemy.cries) {
        if (cry.trim() === '') problems.push(`${enemy.id}: pusty okrzyk`);
        // Litery spoza ASCII zdradzają polski tekst zamiast angielskiego.
        if (!/^[\x20-\x7e]+$/.test(cry)) {
          problems.push(`${enemy.id}: okrzyk "${cry}" nie jest po angielsku`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('małe potwory mówią piskliwie, troll grubo i wolno', () => {
    const byId = (id: string) => enemies.find((enemy) => enemy.id === id)!;

    const troll = byId('troll');
    expect(troll.voicePitch).toBeLessThanOrEqual(0.5);
    expect(troll.voiceRate).toBeLessThanOrEqual(0.6);
    // Troll jest najgrubszym i najwolniejszym w całej paczce.
    for (const enemy of enemies) {
      expect(troll.voicePitch).toBeLessThanOrEqual(enemy.voicePitch);
      expect(troll.voiceRate).toBeLessThanOrEqual(enemy.voiceRate);
    }

    expect(byId('slime').voicePitch).toBeGreaterThanOrEqual(1.5);
    expect(byId('bat').voicePitch).toBeGreaterThanOrEqual(1.5);
    // Mniejsze potwory mówią szybciej niż troll, ale nie szybciej niż zwykle.
    expect(byId('slime').voiceRate).toBeLessThanOrEqual(1);
    expect(byId('bat').voiceRate).toBeLessThanOrEqual(1);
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
        enemies: [rawEnemy('slime', 1, 'Śluz'), rawEnemy('slime', 2, 'Śluz 2')],
      }),
    ).toThrow(/powtórzone id/);
  });

  it('odrzuca życie spoza 1–4', () => {
    expect(() => parseEnemies({ version: 1, enemies: [rawEnemy('x', 0)] })).toThrow(
      /złe życie/,
    );
    expect(() => parseEnemies({ version: 1, enemies: [rawEnemy('x', 5)] })).toThrow(
      /złe życie/,
    );
  });

  it('odrzuca wpis bez nazwy albo grafiki', () => {
    expect(() => parseEnemies({ version: 1, enemies: [rawEnemy('x', 1, ' ')] })).toThrow(
      /nie ma nazwy/,
    );
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...rawEnemy('x', 1), sprite: '' }],
      }),
    ).toThrow(/nie ma grafiki/);
  });

  it('odrzuca zły głos i brak okrzyków', () => {
    const base = { id: 'x', name: 'X', sprite: 'a.png', hp: 1, voicePitch: 1, voiceRate: 1 };

    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, voicePitch: 3, cries: ['Ugh!'] }] }),
    ).toThrow(/voicePitch/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, voiceRate: 0.1, cries: ['Ugh!'] }] }),
    ).toThrow(/voiceRate/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, cries: [] }] }),
    ).toThrow(/cries/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, cries: ['  '] }] }),
    ).toThrow(/cries/);
  });
});

describe('pickEnemyCry', () => {
  it('losuje okrzyk z listy wroga i powtarza go przy tym samym ziarnie', () => {
    const enemy = {
      id: 'x',
      name: 'X',
      sprite: 'a.png',
      hp: 1,
      voicePitch: 1,
      voiceRate: 1,
      cries: ['One!', 'Two!', 'Three!'],
    };

    const first = pickEnemyCry(createRng(42), enemy);
    const second = pickEnemyCry(createRng(42), enemy);

    expect(enemy.cries).toContain(first);
    expect(first).toBe(second);
  });
});
