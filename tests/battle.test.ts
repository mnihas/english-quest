import { describe, expect, it } from 'vitest';
import {
  CORRECT_ANSWER_VIEW_MS,
  CRITIC_ANSWER_VIEW_MS,
  CRITIC_WINDOW_MS,
  ENEMY_DEFEATED_VIEW_MS,
  PLAYER_MAX_HP,
  WRONG_ANSWER_VIEW_MS,
  beginTurn,
  comboMultiplier,
  createBattle,
  currentEnemy,
  enemiesRemaining,
  playCard,
} from '../src/systems/battle';
import type { BattleState, CardPlayResult } from '../src/systems/battle';
import { resolveEnemyTurn } from '../src/systems/combat';
import type { DeckCard, Enemy } from '../src/systems/types';

function enemy(id: string, hp: number, name = id): Enemy {
  return {
    id,
    name,
    sprite: 'kenney-tiny-dungeon/Tiles/tile_0100.png',
    hp,
    voiceId: 'multi_male_test_v3_uranus_bigtts',
    voicePitch: 1,
    voiceRate: 1,
    cries: ['[happy] Ugh!'],
    criesPl: ['Ugh!'],
    voice: 'male',
    hitLinesPl: ['[sad] Auć!'],
    hitLinesEn: ['[sad] Ouch!'],
    tauntLinesPl: Array.from({ length: 8 }, (_, i) => `[confident] Ha! ${String(i + 1)}`),
    tauntLinesEn: Array.from({ length: 8 }, (_, i) => `[confident] Ha! ${String(i + 1)}`),
    actions: [{ type: 'attack', value: 1 }],
  };
}

function card(overrides: Partial<DeckCard> = {}): DeckCard {
  return {
    id: 'test',
    name: 'Test',
    faction: 'kowale',
    art: null,
    damage: 1,
    effect: null,
    ally: null,
    ...overrides,
  };
}

function singleEnemyBattle(hp = 100): BattleState {
  return createBattle({ enemies: [enemy('dummy', hp, 'Manekin')] });
}

/** Odpowiedź bez KRYTYKA (domyślnie 5 s namysłu). */
function play(
  battle: BattleState,
  played: DeckCard = card(),
  correct = true,
  answerMs = 5000,
): CardPlayResult {
  return playCard(battle, { card: played, correct, answerMs });
}

describe('createBattle', () => {
  it('zaczyna od pierwszego wroga, 5 serc, bez tarczy i combo', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 2)] });

    expect(currentEnemy(battle).id).toBe('slime');
    expect(battle.enemyIndex).toBe(0);
    expect(battle.enemyHp).toBe(1);
    expect(battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(battle.shield).toBe(0);
    expect(battle.combo).toBe(0);
    expect(battle.maxCombo).toBe(0);
    expect(battle.correctAnswers).toBe(0);
    expect(battle.playedFactions).toEqual([]);
    expect(battle.summary).toEqual({ damageDealt: 0, bestCombo: 0 });
    expect(battle.status).toBe('ongoing');
  });

  it('pozwala ustawić inne życie gracza', () => {
    expect(createBattle({ enemies: [enemy('a', 2)], playerMaxHp: 2 }).playerHp).toBe(2);
  });

  it('odrzuca pustą listę wrogów i bezsensowne życie', () => {
    expect(() => createBattle({ enemies: [] })).toThrow(RangeError);
    expect(() => createBattle({ enemies: [enemy('a', 2)], playerMaxHp: 0 })).toThrow(RangeError);
  });
});

describe('comboMultiplier', () => {
  it('rośnie x1, x2, x3, x4 i dalej zostaje x4', () => {
    expect([0, 1, 2, 3, 4, 10].map(comboMultiplier)).toEqual([1, 1, 2, 3, 4, 4]);
  });
});

describe('playCard: poprawne odpowiedzi', () => {
  it('pierwsza karta bije raz i zaczyna serię', () => {
    const result = play(singleEnemyBattle());

    expect(result.correct).toBe(true);
    expect(result.damage).toBe(1);
    expect(result.comboMultiplier).toBe(1);
    expect(result.battle.combo).toBe(1);
    expect(result.battle.maxCombo).toBe(1);
    expect(result.battle.enemyHp).toBe(99);
    expect(result.battle.correctAnswers).toBe(1);
    expect(result.pauseMs).toBe(CORRECT_ANSWER_VIEW_MS);
  });

  it('seria daje mnożniki x2, x3, x4', () => {
    let battle = singleEnemyBattle();
    const damages: number[] = [];

    for (let index = 0; index < 5; index += 1) {
      const result = play(battle);
      damages.push(result.damage);
      battle = result.battle;
    }

    expect(damages).toEqual([1, 2, 3, 4, 4]);
    expect(battle.combo).toBe(5);
    expect(battle.maxCombo).toBe(5);
  });

  it('KRYTYK w ciągu 3 sekund podwaja obrażenia', () => {
    const fast = play(singleEnemyBattle(), card(), true, CRITIC_WINDOW_MS);
    expect(fast.critic).toBe(true);
    expect(fast.damage).toBe(2);
    expect(fast.pauseMs).toBe(CRITIC_ANSWER_VIEW_MS);

    const slow = play(singleEnemyBattle(), card(), true, CRITIC_WINDOW_MS + 1);
    expect(slow.critic).toBe(false);
    expect(slow.damage).toBe(1);
  });

  it('KRYTYK łączy się z combo', () => {
    const first = play(singleEnemyBattle());
    const second = play(first.battle, card(), true, 2999);

    expect(second.critic).toBe(true);
    expect(second.comboMultiplier).toBe(2);
    expect(second.damage).toBe(4);
  });

  it('nie zmienia starego stanu', () => {
    const battle = singleEnemyBattle();
    play(battle);

    expect(battle.enemyHp).toBe(100);
    expect(battle.combo).toBe(0);
    expect(battle.correctAnswers).toBe(0);
  });
});

describe('playCard: bonus sojuszu', () => {
  const allyCard = card({ damage: 1, ally: { type: 'damage', value: 2 }, faction: 'kowale' });

  it('pierwsza karta frakcji nie dostaje bonusu', () => {
    const result = play(singleEnemyBattle(), allyCard);

    expect(result.allyBonus).toBe(false);
    expect(result.damage).toBe(1);
  });

  it('druga karta tej samej frakcji w turze dostaje bonus', () => {
    const first = play(singleEnemyBattle(), card({ faction: 'kowale' }));
    const second = play(first.battle, allyCard);

    expect(second.allyBonus).toBe(true);
    expect(second.comboMultiplier).toBe(2);
    // (1 obrażenie karty + 2 z sojuszu) × combo x2
    expect(second.damage).toBe(6);
  });

  it('inna frakcja nie daje bonusu', () => {
    const first = play(singleEnemyBattle(), card({ faction: 'kowale' }));
    const other = play(
      first.battle,
      card({ faction: 'kupcy', id: 'kupiec' }),
    );

    expect(other.allyBonus).toBe(false);
  });

  it('nowa tura zeruje frakcje', () => {
    const first = play(singleEnemyBattle(), card({ faction: 'kowale' }));
    const nextTurn = beginTurn(first.battle);

    expect(nextTurn.playedFactions).toEqual([]);
    expect(play(nextTurn, allyCard).allyBonus).toBe(false);
  });
});

describe('playCard: tarcza', () => {
  it('karta z tarczą dodaje punkty tarczy graczowi', () => {
    const shieldCard = card({ damage: 1, effect: { type: 'shield', value: 2 } });
    const afterCard = play(singleEnemyBattle(), shieldCard);
    expect(afterCard.shieldGained).toBe(2);
    expect(afterCard.battle.shield).toBe(2);
  });
});

describe('playCard: tarcza wroga', () => {
  it('tarcza wroga pochłania cios, a nadmiar dochodzi do życia', () => {
    const battle = { ...createBattle({ enemies: [enemy('w', 4)] }), enemyShield: 2 };
    const result = play(battle, card({ damage: 3 }));

    expect(result.enemyShieldAbsorbed).toBe(2);
    expect(result.damage).toBe(3);
    expect(result.battle.enemyHp).toBe(3);
    expect(result.battle.enemyShield).toBe(0);
  });

  it('tarcza wroga zeruje się przy przejściu do następnego wroga', () => {
    const battle = { ...createBattle({ enemies: [enemy('slime', 1), enemy('bat', 2)] }), enemyShield: 5 };
    const result = play(battle, card({ damage: 6 }));

    expect(result.enemyDefeated).toBe(true);
    expect(result.battle.enemyIndex).toBe(1);
    expect(result.battle.enemyShield).toBe(0);
    expect(result.battle.enemyActionIndex).toBe(0);
  });
});

describe('playCard: leczenie i dobieranie', () => {
  it('leczy do maksimum i nie przekracza go', () => {
    const battle = { ...singleEnemyBattle(), playerHp: 3 };

    const healed = play(battle, card({ damage: 0, effect: { type: 'heart', value: 2 } }));
    expect(healed.healed).toBe(2);
    expect(healed.battle.playerHp).toBe(PLAYER_MAX_HP);

    const full = play(healed.battle, card({ damage: 0, effect: { type: 'heart', value: 2 } }));
    expect(full.healed).toBe(0);
    expect(full.battle.playerHp).toBe(PLAYER_MAX_HP);
  });

  it('karta dobierająca zgłasza, ile kart dobrać', () => {
    const result = play(
      singleEnemyBattle(),
      card({ damage: 0, effect: { type: 'draw', value: 2 } }),
    );

    expect(result.drawCount).toBe(2);
    expect(result.damage).toBe(0);
  });
});

describe('playCard: błędna odpowiedź', () => {
  it('zeruje serię, zabiera 1 serce i każe czekać 2 sekundy', () => {
    let battle = singleEnemyBattle();
    battle = play(battle).battle;
    battle = play(battle).battle;
    expect(battle.combo).toBe(2);

    const result = play(battle, card(), false);

    expect(result.correct).toBe(false);
    expect(result.damage).toBe(0);
    expect(result.heartsLost).toBe(1);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP - 1);
    expect(result.battle.combo).toBe(0);
    expect(result.battle.maxCombo).toBe(2);
    expect(result.status).toBe('ongoing');
    expect(result.pauseMs).toBe(WRONG_ANSWER_VIEW_MS);
  });

  it('tarcza pochłania pomyłkę i nie zabiera serca', () => {
    const battle = { ...singleEnemyBattle(), shield: 2 };

    const result = play(battle, card(), false);

    expect(result.heartsLost).toBe(0);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(result.battle.shield).toBe(1);
    expect(result.status).toBe('ongoing');
  });

  it('pomyłka przy 1 sercu kończy runę przegraną', () => {
    const battle = { ...singleEnemyBattle(), playerHp: 1 };

    const result = play(battle, card(), false);

    expect(result.heartsLost).toBe(1);
    expect(result.battle.playerHp).toBe(0);
    expect(result.status).toBe('lost');
    expect(result.battle.status).toBe('lost');
  });
});

describe('playCard: podsumowanie walki', () => {
  it('sumuje obrażenia i najlepsze combo w bieżącej walce', () => {
    let battle = singleEnemyBattle();
    battle = play(battle).battle;
    const second = play(battle);

    expect(second.summary).toEqual({ damageDealt: 3, bestCombo: 2 });
    expect(second.battle.summary).toEqual({ damageDealt: 3, bestCombo: 2 });
  });

  it('podsumowanie zeruje się po przejściu do następnego wroga', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 5)] });
    const hit = play(battle);

    expect(hit.enemyDefeated).toBe(true);
    expect(hit.summary).toEqual({ damageDealt: 1, bestCombo: 1 });
    expect(hit.battle.summary).toEqual({ damageDealt: 0, bestCombo: 0 });
  });

  it('pomyłka nie zmienia podsumowania', () => {
    const battle = play(singleEnemyBattle()).battle;
    const wrong = play(battle, card(), false);

    expect(wrong.summary).toEqual({ damageDealt: 1, bestCombo: 1 });
    expect(wrong.battle.summary).toEqual({ damageDealt: 1, bestCombo: 1 });
    expect(wrong.heartsLost).toBe(1);
  });
});

describe('playCard: kolejka wrogów', () => {
  it('po pokonaniu wroga przechodzi do następnego z pełnym życiem', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 2)] });
    const result = play(battle);

    expect(result.enemyDefeated).toBe(true);
    expect(result.status).toBe('ongoing');
    expect(result.battle.enemyIndex).toBe(1);
    expect(currentEnemy(result.battle).id).toBe('bat');
    expect(result.battle.enemyHp).toBe(2);
    expect(result.pauseMs).toBe(ENEMY_DEFEATED_VIEW_MS);
  });

  it('seria przechodzi na następnego wroga', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 5)] });
    const afterSlime = play(battle).battle;
    const hitBat = play(afterSlime);

    expect(hitBat.battle.enemyIndex).toBe(1);
    expect(hitBat.battle.combo).toBe(2);
    expect(hitBat.damage).toBe(2);
  });

  it('pokonanie ostatniego wroga kończy runę wygraną', () => {
    let battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 1)] });
    battle = play(battle).battle;
    const finish = play(battle);

    expect(finish.enemyDefeated).toBe(true);
    expect(finish.status).toBe('won');
    expect(finish.battle.status).toBe('won');
  });

  it('po końcu runy karty nic już nie zmieniają', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1)], playerMaxHp: 1 });
    const lost = resolveEnemyTurn(battle).battle;
    expect(lost.status).toBe('lost');

    const after = playCard(lost, { card: card(), correct: true, answerMs: 1000 });

    expect(after.battle).toBe(lost);
    expect(after.damage).toBe(0);
    expect(after.pauseMs).toBe(0);
  });
});

describe('enemiesRemaining (W-81)', () => {
  it('liczy wrogów do pokonania łącznie z obecnym i spada po każdym pokonanym', () => {
    const start = createBattle({
      enemies: [enemy('slime', 1), enemy('bat', 1), enemy('spider', 1)],
    });
    expect(enemiesRemaining(start)).toBe(3);

    const afterSlime = play(start).battle;
    expect(enemiesRemaining(afterSlime)).toBe(2);

    const afterBat = play(afterSlime).battle;
    expect(enemiesRemaining(afterBat)).toBe(1);
  });

  it('po pokonaniu ostatniego wroga jest 0, a nowa runa znów liczy od pełna', () => {
    const first = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 1)] });
    const afterFirst = play(first).battle;
    expect(enemiesRemaining(afterFirst)).toBe(1);

    const won = play(afterFirst).battle;
    expect(won.status).toBe('won');
    expect(enemiesRemaining(won)).toBe(0);

    const nextRun = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 1)] });
    expect(enemiesRemaining(nextRun)).toBe(2);
  });
});
