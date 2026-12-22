import { describe, expect, it } from 'vitest';
import { PLAYER_MAX_HP, createBattle } from '../src/systems/battle';
import type { BattleState } from '../src/systems/battle';
import { currentEnemyAction, resolveEnemyTurn } from '../src/systems/combat';
import type { Enemy, EnemyAction } from '../src/systems/types';

function enemy(id: string, actions: EnemyAction[], hp = 10): Enemy {
  return {
    id,
    name: { pl: id, en: id },
    sprite: 'a.png',
    hp,
    voiceId: 'multi_male_test_v3_uranus_bigtts',
    voicePitch: 1,
    voiceRate: 1,
    cries: { pl: ['Ugh!'], en: ['[happy] Ugh!'] },
    voice: 'male',
    hitLines: { pl: ['[sad] Auć!'], en: ['[sad] Ouch!'] },
    tauntLines: {
      pl: Array.from({ length: 8 }, (_, i) => `[confident] Ha! ${String(i + 1)}`),
      en: Array.from({ length: 8 }, (_, i) => `[confident] Ha! ${String(i + 1)}`),
    },
    actions,
  };
}

function battleWith(actions: EnemyAction[], playerMaxHp = PLAYER_MAX_HP): BattleState {
  return createBattle({ enemies: [enemy('w', actions)], playerMaxHp });
}

/** Tarcza gracza podana wprost — tak wygląda stan po zagraniu karty z tarczą. */
function withShield(battle: BattleState, shield: number): BattleState {
  return { ...battle, shield };
}

describe('resolveEnemyTurn', () => {
  it('tarcza pochłania cios, a nadmiar zdejmuje serca', () => {
    let battle = withShield(battleWith([{ type: 'attack', value: 3 }]), 2);

    const result = resolveEnemyTurn(battle);

    expect(result.shieldAbsorbed).toBe(2);
    expect(result.heartsLost).toBe(1);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP - 1);
    expect(result.battle.shield).toBe(0);
  });

  it('cios w całości pochłonięty tarczą nie zabiera serc', () => {
    const battle = withShield(battleWith([{ type: 'attack', value: 2 }]), 3);

    const result = resolveEnemyTurn(battle);

    expect(result.shieldAbsorbed).toBe(2);
    expect(result.heartsLost).toBe(0);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(result.battle.shield).toBe(0);
  });

  it('tarcza gracza zeruje się na końcu tury wroga, nawet gdy nic nie pochłonęła', () => {
    const battle = withShield(battleWith([{ type: 'block', value: 2 }]), 5);

    const result = resolveEnemyTurn(battle);

    expect(result.battle.shield).toBe(0);
    expect(result.enemyShieldGained).toBe(2);
    expect(result.battle.enemyShield).toBe(2);
  });

  it('obrona wroga daje mu tarczę i nie bije gracza', () => {
    const result = resolveEnemyTurn(battleWith([{ type: 'block', value: 2 }]));

    expect(result.action.type).toBe('block');
    expect(result.heartsLost).toBe(0);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(result.battle.enemyShield).toBe(2);
  });

  it('mocny cios przy zerze serc kończy runę przegraną', () => {
    const battle = createBattle({
      enemies: [enemy('w', [{ type: 'strong', value: 4 }])],
      playerMaxHp: 3,
    });

    const result = resolveEnemyTurn(battle);

    expect(result.heartsLost).toBe(3);
    expect(result.battle.playerHp).toBe(0);
    expect(result.battle.status).toBe('lost');
  });
});

describe('currentEnemyAction', () => {
  it('akcje idą po kolei w pętli', () => {
    const actions: EnemyAction[] = [
      { type: 'attack', value: 1 },
      { type: 'block', value: 2 },
      { type: 'strong', value: 4 },
    ];
    let battle = battleWith(actions);

    expect(currentEnemyAction(battle)).toEqual(actions[0]);
    battle = resolveEnemyTurn(battle).battle;
    expect(currentEnemyAction(battle)).toEqual(actions[1]);
    battle = resolveEnemyTurn(battle).battle;
    expect(currentEnemyAction(battle)).toEqual(actions[2]);
    battle = resolveEnemyTurn(battle).battle;
    // Po ostatniej akcji indeks zawija do pierwszej.
    expect(currentEnemyAction(battle)).toEqual(actions[0]);
  });
});