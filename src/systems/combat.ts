/**
 * Tura wroga i akcje wroga.
 *
 * Każdy wróg ma w `enemies.json` listę `actions`, które wykonuje po kolei
 * w pętli (jedna na koniec każdej tury gracza):
 * - „attack” — zwykły cios (miecz),
 * - „block”  — wróg się broni: dostaje tarczę na następną turę gracza,
 * - „strong” — mocny cios (czaszka).
 *
 * Cios wroga najpierw zdejmuje punkty z tarczy gracza, a reszta (nadmiar)
 * odbiera serca. Na końcu tury wroga tarcza gracza i tak spada do zera,
 * a indeks akcji przesuwa się o jeden (z zawinięciem na koniec listy).
 *
 * Czysty TypeScript bez Phasera — wszystko da się sprawdzić w Vitest.
 */

import type { BattleState, BattleStatus } from './battle';
import { currentEnemy } from './battle';
import type { EnemyAction } from './types';

/** Następna akcja bieżącego wroga (ta, którą pokazuje ikona zapowiedzi). */
export function currentEnemyAction(battle: BattleState): EnemyAction {
  const actions = currentEnemy(battle).actions;
  const index = battle.enemyActionIndex % actions.length;
  const action = actions[index];
  // Lista akcji jest walidowana przy wczytaniu (parseEnemies), więc tu musi być.
  if (action === undefined) {
    throw new RangeError('combat: wróg bez akcji');
  }
  return action;
}

/** Wynik rozliczenia końca tury gracza i ciosu wroga. */
export interface EnemyTurnResult {
  readonly battle: BattleState;
  /** Akcja, którą wróg właśnie wykonał. */
  readonly action: EnemyAction;
  /** Ile punktów ciosu pochłonęła tarcza gracza. */
  readonly shieldAbsorbed: number;
  /** Ile serc stracił gracz (nadmiar ponad tarczę). */
  readonly heartsLost: number;
  /** Ile punktów tarczy wróg zdobył (tylko przy „block”). */
  readonly enemyShieldGained: number;
  readonly status: BattleStatus;
}

/**
 * Rozlicza turę wroga po końcu tury gracza.
 *
 * Kolejność: tarcza wroga się zeruje (chroniła poprzednią turę gracza),
 * wróg wykonuje swoją akcję, tarcza gracza spada do zera, indeks akcji
 * przesuwa się w pętli. Przy „attack”/„strong” nadmiar obrażeń ponad tarczę
 * zdejmuje serca; przy zerze serc runa kończy się porażką.
 */
export function resolveEnemyTurn(battle: BattleState): EnemyTurnResult {
  const action = currentEnemyAction(battle);
  const actions = currentEnemy(battle).actions;
  const nextIndex = (battle.enemyActionIndex + 1) % actions.length;

  // Tarcza wroga chroniła poprzednią turę gracza — teraz się zużyła.
  if (battle.status !== 'ongoing') {
    return {
      battle,
      action,
      shieldAbsorbed: 0,
      heartsLost: 0,
      enemyShieldGained: 0,
      status: battle.status,
    };
  }

  let base: BattleState = {
    ...battle,
    enemyShield: 0,
    enemyActionIndex: nextIndex,
    // Tarcza gracza nie przenosi się na następną turę — zawsze się zeruje.
    shield: 0,
  };

  if (action.type === 'block') {
    const enemyShieldGained = Math.max(0, Math.round(action.value));
    base = { ...base, enemyShield: enemyShieldGained };
    return {
      battle: base,
      action,
      shieldAbsorbed: 0,
      heartsLost: 0,
      enemyShieldGained,
      status: base.status,
    };
  }

  // attack / strong
  const hit = Math.max(0, Math.round(action.value));
  const shieldAbsorbed = Math.min(battle.shield, hit);
  const remaining = hit - shieldAbsorbed;
  const playerHp = Math.max(0, battle.playerHp - remaining);
  const heartsLost = battle.playerHp - playerHp;
  const status: BattleStatus = playerHp === 0 ? 'lost' : 'ongoing';

  return {
    battle: { ...base, playerHp, status },
    action,
    shieldAbsorbed,
    heartsLost,
    enemyShieldGained: 0,
    status,
  };
}