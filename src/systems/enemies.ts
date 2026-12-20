/**
 * Wrogowie z enemies.json.
 *
 * Plik danych sprawdzamy raz, przy wczytaniu, żeby literówka w JSON-ie
 * (np. życie 0 albo powtórzone id) wywaliła się od razu i z czytelnym komunikatem,
 * a nie dopiero w środku walki. Czysty TypeScript bez Phasera — da się testować.
 */

import type { Rng } from './rng';
import type { EnemiesData, Enemy, EnemyVoice } from './types';

/** Zakres życia wroga przyjęty w danych. */
export const MIN_ENEMY_HP = 1;
export const MAX_ENEMY_HP = 4;

/** Zakres wysokości głosu (Web Speech API: 0 = grubo, 2 = piskliwie). */
export const MIN_VOICE_PITCH = 0.1;
export const MAX_VOICE_PITCH = 2;

/** Zakres tempa okrzyku (1 = normalnie, 2 = dwa razy szybciej). */
export const MIN_VOICE_RATE = 0.5;
export const MAX_VOICE_RATE = 2;

/** Ile okrzyków musi mieć wróg, żeby losowanie miało sens. */
export const MIN_ENEMY_CRIES = 1;

/** Ile polskich kwestii po trafieniu musi mieć wróg. */
export const MIN_ENEMY_HIT_LINES = 1;

/**
 * Maksymalna długość polskiej kwestii. Dłuższy tekst nie mieści się
 * w dymku nad wrogiem na iPhonie.
 */
export const MAX_HIT_LINE_LENGTH = 50;

/** Dozwolone płcie głosu wroga. */
const ENEMY_VOICES: readonly EnemyVoice[] = ['male', 'female'];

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
    if (
      !Number.isFinite(enemy.voicePitch) ||
      enemy.voicePitch < MIN_VOICE_PITCH ||
      enemy.voicePitch > MAX_VOICE_PITCH
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma zły voicePitch ${String(enemy.voicePitch)} (ma być ${String(MIN_VOICE_PITCH)}–${String(MAX_VOICE_PITCH)})`,
      );
    }
    if (
      !Number.isFinite(enemy.voiceRate) ||
      enemy.voiceRate < MIN_VOICE_RATE ||
      enemy.voiceRate > MAX_VOICE_RATE
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma zły voiceRate ${String(enemy.voiceRate)} (ma być ${String(MIN_VOICE_RATE)}–${String(MAX_VOICE_RATE)})`,
      );
    }
    if (
      !Array.isArray(enemy.cries) ||
      enemy.cries.length < MIN_ENEMY_CRIES ||
      enemy.cries.some((cry) => typeof cry !== 'string' || cry.trim() === '')
    ) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy okrzyków (cries)`);
    }
    if (!ENEMY_VOICES.includes(enemy.voice)) {
      throw new RangeError(
        `enemies: ${enemy.id} ma zły głos "${String(enemy.voice)}" (ma być "male" albo "female")`,
      );
    }
    if (
      !Array.isArray(enemy.hitLinesPl) ||
      enemy.hitLinesPl.length < MIN_ENEMY_HIT_LINES ||
      enemy.hitLinesPl.some((line) => typeof line !== 'string' || line.trim() === '')
    ) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy polskich kwestii (hitLinesPl)`);
    }
    const tooLong = enemy.hitLinesPl.find((line) => line.length > MAX_HIT_LINE_LENGTH);
    if (tooLong !== undefined) {
      throw new RangeError(
        `enemies: ${enemy.id} ma za długą kwestię (${String(tooLong.length)} znaków, max ${String(MAX_HIT_LINE_LENGTH)}): "${tooLong}"`,
      );
    }

    enemies.push({
      ...enemy,
      cries: enemy.cries.slice(),
      hitLinesPl: enemy.hitLinesPl.slice(),
    });
  }

  return enemies;
}

/**
 * Losuje okrzyk wroga z jego listy `cries`.
 * Losowanie idzie przez `rng.ts`, żeby to samo ziarno dawało ten sam okrzyk.
 */
export function pickEnemyCry(rng: Rng, enemy: Enemy): string {
  return rng.pick(enemy.cries);
}

/**
 * Losuje polską kwestię po trafieniu, ale nigdy nie powtarza `lastLine`
 * (kwestii powiedzianej przed chwilą). Gdy wróg ma tylko jedną kwestię,
 * zwraca ją mimo wszystko.
 */
export function pickEnemyHitLine(
  rng: Rng,
  enemy: Enemy,
  lastLine: string | null = null,
): string {
  const fresh =
    lastLine === null ? enemy.hitLinesPl : enemy.hitLinesPl.filter((line) => line !== lastLine);
  return rng.pick(fresh.length > 0 ? fresh : enemy.hitLinesPl);
}
