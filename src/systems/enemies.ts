/**
 * Wrogowie z enemies.json.
 *
 * Plik danych sprawdzamy raz, przy wczytaniu, żeby literówka w JSON-ie
 * (np. życie 0 albo powtórzone id) wywaliła się od razu i z czytelnym komunikatem,
 * a nie dopiero w środku walki. Czysty TypeScript bez Phasera — da się testować.
 */

import type { EnemiesData, Enemy } from './types';

/** Zakres życia wroga przyjęty w danych. */
export const MIN_ENEMY_HP = 1;
export const MAX_ENEMY_HP = 4;

/**
 * Sprawdza listę wrogów i zwraca ją jako niemodyfikowalną tablicę.
 * Rzuca `RangeError`, gdy dane są niespójne.
 */
export function parseEnemies(data: EnemiesData): readonly Enemy[] {
  if (!Array.isArray(data.enemies) || data.enemies.length === 0) {
    throw new RangeError('enemies: pusta lista wrogów');
  }

  const seen = new Set<string>();
  const enemies: Enemy[] = [];

  for (const enemy of data.enemies) {
    if (typeof enemy.id !== 'string' || enemy.id.trim() === '') {
      throw new RangeError('enemies: wróg bez id');
    }
    if (seen.has(enemy.id)) {
      throw new RangeError(`enemies: powtórzone id "${enemy.id}"`);
    }
    seen.add(enemy.id);

    if (typeof enemy.name !== 'string' || enemy.name.trim() === '') {
      throw new RangeError(`enemies: ${enemy.id} nie ma nazwy`);
    }
    if (typeof enemy.sprite !== 'string' || enemy.sprite.trim() === '') {
      throw new RangeError(`enemies: ${enemy.id} nie ma grafiki`);
    }
    if (
      !Number.isInteger(enemy.hp) ||
      enemy.hp < MIN_ENEMY_HP ||
      enemy.hp > MAX_ENEMY_HP
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe życie ${String(enemy.hp)} (ma być ${String(MIN_ENEMY_HP)}–${String(MAX_ENEMY_HP)})`,
      );
    }

    enemies.push({ ...enemy });
  }

  return enemies;
}
