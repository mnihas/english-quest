import { describe, expect, it } from 'vitest';
import {
  CRITIC_ANSWER_VIEW_MS,
  CRITIC_BONUS,
  CRITIC_WINDOW_MS,
  ENEMY_DEFEATED_VIEW_MS,
  MAX_WORDS_PER_CARD,
  PLAYER_MAX_HP,
  WRONG_ANSWER_VIEW_MS,
  beginTurn,
  cardEffectTotals,
  createBattle,
  currentEnemy,
  enemiesRemaining,
  enemyFlees,
  isCriticAnswer,
  isKnownWord,
  playCard,
} from '../src/systems/battle';
import type { BattleState, CardPlayResult } from '../src/systems/battle';
import { resolveEnemyTurn } from '../src/systems/combat';
import type { WordProgressMap } from '../src/systems/difficulty';
import { createEmptyWordProgress } from '../src/systems/wordStages';
import type { DeckCard, Enemy } from '../src/systems/types';

function enemy(id: string, hp: number, name = id): Enemy {
  return {
    id,
    name: { pl: name, en: name },
    sprite: 'kenney-tiny-dungeon/Tiles/tile_0100.png',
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
    actions: [{ type: 'attack', value: 1 }],
  };
}

function card(overrides: Partial<DeckCard> = {}): DeckCard {
  return {
    id: 'test',
    name: { pl: 'Test', en: 'Test' },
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

interface PlayOptions {
  words?: number;
  missed?: boolean;
  critic?: boolean;
}

/** Rozlicza kartę: domyślnie 1 trafione słowo, bez pudła i bez KRYTYKA. */
function play(
  battle: BattleState,
  played: DeckCard = card(),
  options: PlayOptions = {},
): CardPlayResult {
  return playCard(battle, {
    card: played,
    wordsCorrect: options.words ?? 1,
    missed: options.missed ?? false,
    critic: options.critic ?? false,
  });
}

describe('createBattle', () => {
  it('zaczyna od pierwszego wroga, 5 serc, bez tarczy i serii', () => {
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

describe('KRYTYK (W-85)', () => {
  const progress: WordProgressMap = {
    known: { ...createEmptyWordProgress(), streak: 1, lastWrong: false },
    wrong: { ...createEmptyWordProgress(), streak: 0, lastWrong: true },
  };

  it('pada tylko na słowo, którego ostatnia odpowiedź była dobra', () => {
    expect(isKnownWord(progress, 'known')).toBe(true);
    expect(isKnownWord(progress, 'wrong')).toBe(false);
    expect(isKnownWord(progress, 'new')).toBe(false);
  });

  it('liczy się w ciągu 3 sekund od pokazania słowa', () => {
    expect(isCriticAnswer(progress, 'known', CRITIC_WINDOW_MS)).toBe(true);
    expect(isCriticAnswer(progress, 'known', CRITIC_WINDOW_MS + 1)).toBe(false);
    expect(isCriticAnswer(progress, 'wrong', 500)).toBe(false);
    expect(isCriticAnswer(progress, 'new', 500)).toBe(false);
  });
});

describe('playCard: siła x1–x3 (W-85)', () => {
  it('karta za 2 obrażenia przy 3 słowach zadaje 6', () => {
    const played = card({ damage: 2 });
    const one = play(singleEnemyBattle(), played, { words: 1 });
    const two = play(singleEnemyBattle(), played, { words: 2 });
    const three = play(singleEnemyBattle(), played, { words: 3 });

    expect([one.strength, two.strength, three.strength]).toEqual([1, 2, 3]);
    expect([one.damage, two.damage, three.damage]).toEqual([2, 4, 6]);
  });

  it('mnoży tarczę, leczenie i dobieranie razem z premią sojuszu', () => {
    const battle = singleEnemyBattle();
    const shieldCard = card({
      damage: 0,
      effect: { type: 'shield', value: 2 },
      ally: { type: 'shield', value: 1 },
    });
    expect(cardEffectTotals(battle, shieldCard, 3, false).shield).toBe(6);

    const second = { ...battle, playedFactions: ['kowale' as const] };
    expect(cardEffectTotals(second, shieldCard, 3, false).shield).toBe(9);

    const healCard = card({
      damage: 0,
      effect: { type: 'heart', value: 2 },
      ally: { type: 'draw', value: 1 },
    });
    const totals = cardEffectTotals(second, healCard, 3, false);
    expect(totals.heal).toBe(6);
    expect(totals.draw).toBe(3);
  });

  it('leczy i dwoi tarczę, ale nie przekracza limitu serc', () => {
    const battle = { ...singleEnemyBattle(), playerHp: 2 };
    const healed = play(
      battle,
      card({ damage: 0, effect: { type: 'heart', value: 2 } }),
      { words: 3 },
    );
    expect(healed.healed).toBe(3);
    expect(healed.battle.playerHp).toBe(PLAYER_MAX_HP);

    const shielded = play(
      singleEnemyBattle(),
      card({ damage: 0, effect: { type: 'shield', value: 2 } }),
      { words: 3 },
    );
    expect(shielded.shieldGained).toBe(6);
    expect(shielded.battle.shield).toBe(6);

    const drawn = play(
      singleEnemyBattle(),
      card({ damage: 0, effect: { type: 'draw', value: 1 } }),
      { words: 3 },
    );
    expect(drawn.drawCount).toBe(3);
  });

  it('premia sojuszu też jest mnożona przez siłę', () => {
    const first = play(singleEnemyBattle(), card({ faction: 'kowale' }));
    const allyCard = card({
      damage: 1,
      faction: 'kowale',
      ally: { type: 'damage', value: 2 },
    });
    const second = play(first.battle, allyCard, { words: 3 });

    expect(second.allyBonus).toBe(true);
    expect(second.damage).toBe(9);
  });

  it('KRYTYK dodaje +1 po mnożniku, raz na kartę', () => {
    const fast = play(singleEnemyBattle(), card({ damage: 2 }), { words: 2, critic: true });
    expect(fast.critic).toBe(true);
    expect(fast.damage).toBe(2 * 2 + CRITIC_BONUS);
    expect(fast.pauseMs).toBe(CRITIC_ANSWER_VIEW_MS);

    const slow = play(singleEnemyBattle(), card({ damage: 2 }), { words: 2, critic: false });
    expect(slow.critic).toBe(false);
    expect(slow.damage).toBe(4);
  });

  it('KRYTYK nie działa na kartę bez obrażeń ani przy pudle', () => {
    const noDamage = play(
      singleEnemyBattle(),
      card({ damage: 0, effect: { type: 'shield', value: 2 } }),
      { words: 1, critic: true },
    );
    expect(noDamage.critic).toBe(false);
    expect(noDamage.shieldGained).toBe(2);

    const missed = play(singleEnemyBattle(), card({ damage: 2 }), {
      words: 2,
      missed: true,
      critic: true,
    });
    expect(missed.critic).toBe(false);
    expect(missed.damage).toBe(2);
  });
});

describe('playCard: seria bez mnożnika (W-85)', () => {
  it('seria rośnie, ale obrażenia są zawsze takie same', () => {
    let battle = singleEnemyBattle();
    const damages: number[] = [];

    for (let index = 0; index < 5; index += 1) {
      const result = play(battle, card({ damage: 1 }), { words: 1 });
      damages.push(result.damage);
      battle = result.battle;
    }

    expect(damages).toEqual([1, 1, 1, 1, 1]);
    expect(battle.combo).toBe(5);
    expect(battle.maxCombo).toBe(5);
    expect(battle.correctAnswers).toBe(5);
  });

  it('kilka słów na karcie zwiększa serię o tyle samo punktów', () => {
    const first = play(singleEnemyBattle(), card({ damage: 1 }), { words: 2 });
    expect(first.battle.combo).toBe(2);
    const second = play(first.battle, card({ damage: 1 }), { words: 1 });
    expect(second.battle.combo).toBe(3);
    expect(second.battle.maxCombo).toBe(3);
    expect(second.battle.correctAnswers).toBe(3);
  });
});

describe('playCard: tarcza wroga', () => {
  it('tarcza wroga pochłania cios, a nadmiar dochodzi do życia', () => {
    const battle = { ...createBattle({ enemies: [enemy('w', 4)] }), enemyShield: 2 };
    const result = play(battle, card({ damage: 3 }), { words: 1 });

    expect(result.enemyShieldAbsorbed).toBe(2);
    expect(result.damage).toBe(3);
    expect(result.battle.enemyHp).toBe(3);
    expect(result.battle.enemyShield).toBe(0);
  });

  it('siła x2 pokonuje tarczę i życie wroga', () => {
    const battle = { ...createBattle({ enemies: [enemy('w', 4)] }), enemyShield: 2 };
    const result = play(battle, card({ damage: 3 }), { words: 2 });

    expect(result.enemyShieldAbsorbed).toBe(2);
    expect(result.battle.enemyHp).toBe(0);
    expect(result.enemyDefeated).toBe(true);
    expect(result.status).toBe('won');
  });

  it('tarcza wroga zeruje się przy przejściu do następnego wroga', () => {
    const battle = { ...createBattle({ enemies: [enemy('slime', 1), enemy('bat', 2)] }), enemyShield: 5 };
    const result = play(battle, card({ damage: 6 }), { words: 1 });

    expect(result.enemyDefeated).toBe(true);
    expect(result.battle.enemyIndex).toBe(1);
    expect(result.battle.enemyShield).toBe(0);
    expect(result.battle.enemyActionIndex).toBe(0);
  });
});

describe('playCard: pudło (W-85, W-19)', () => {
  it('pudło na 1. słowie blokuje kartę: 0 obrażeń, 1 serce, seria 0', () => {
    let battle = singleEnemyBattle();
    battle = play(battle).battle;
    battle = play(battle).battle;
    expect(battle.combo).toBe(2);

    const result = play(battle, card({ damage: 3 }), { words: 0, missed: true });

    expect(result.correct).toBe(false);
    expect(result.cardPlayed).toBe(false);
    expect(result.strength).toBe(0);
    expect(result.damage).toBe(0);
    expect(result.heartsLost).toBe(1);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP - 1);
    expect(result.battle.enemyHp).toBe(98);
    expect(result.battle.combo).toBe(0);
    expect(result.battle.maxCombo).toBe(2);
    expect(result.status).toBe('ongoing');
    expect(result.pauseMs).toBe(WRONG_ANSWER_VIEW_MS);
  });

  it('tarcza pochłania punkt ciosu i nie zabiera serca', () => {
    const battle = { ...singleEnemyBattle(), shield: 2 };
    const result = play(battle, card(), { words: 0, missed: true });

    expect(result.heartsLost).toBe(0);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(result.battle.shield).toBe(1);
  });

  it('pudło na 1. słowie przy 1 sercu kończy runę przegraną', () => {
    const battle = { ...singleEnemyBattle(), playerHp: 1 };
    const result = play(battle, card({ damage: 5 }), { words: 0, missed: true });

    expect(result.cardPlayed).toBe(false);
    expect(result.battle.playerHp).toBe(0);
    expect(result.battle.enemyHp).toBe(100);
    expect(result.status).toBe('lost');
  });

  it('pudło na 2. słowie: karta działa z siłą x1, 1 punkt ciosu, seria 0', () => {
    const result = play(singleEnemyBattle(), card({ damage: 2 }), {
      words: 1,
      missed: true,
      critic: true,
    });

    expect(result.correct).toBe(false);
    expect(result.cardPlayed).toBe(true);
    expect(result.strength).toBe(1);
    expect(result.damage).toBe(2);
    expect(result.heartsLost).toBe(1);
    expect(result.battle.combo).toBe(0);
    expect(result.battle.maxCombo).toBe(1);
    expect(result.battle.correctAnswers).toBe(1);
    expect(result.status).toBe('ongoing');
  });

  it('pudło na 3. słowie: karta działa x1 mimo dwóch trafionych słów', () => {
    const result = play(singleEnemyBattle(), card({ damage: 2 }), {
      words: 2,
      missed: true,
    });

    expect(result.cardPlayed).toBe(true);
    expect(result.damage).toBe(2);
    expect(result.battle.combo).toBe(0);
    expect(result.battle.maxCombo).toBe(2);
    expect(result.battle.correctAnswers).toBe(2);
  });

  it('pudło przy ryzyku zabiera ostatnie serce: przegrana i karta nie działa', () => {
    const battle = { ...singleEnemyBattle(), playerHp: 1 };
    const result = play(battle, card({ damage: 5 }), { words: 2, missed: true });

    expect(result.cardPlayed).toBe(false);
    expect(result.damage).toBe(0);
    expect(result.battle.enemyHp).toBe(100);
    expect(result.status).toBe('lost');
    expect(result.battle.playerHp).toBe(0);
  });

  it('pudło przy ryzyku może pokonać wroga kartą x1', () => {
    const battle = createBattle({ enemies: [enemy('slime', 2)] });
    const result = play(battle, card({ damage: 2 }), { words: 1, missed: true });

    expect(result.cardPlayed).toBe(true);
    expect(result.enemyDefeated).toBe(true);
    expect(result.status).toBe('won');
  });
});

describe('playCard: podsumowanie walki', () => {
  it('sumuje obrażenia i najlepszą serię w bieżącej walce', () => {
    let battle = singleEnemyBattle();
    battle = play(battle).battle;
    const second = play(battle, card({ damage: 2 }), { words: 2 });

    expect(second.summary).toEqual({ damageDealt: 1 + 4, bestCombo: 3 });
    expect(second.battle.summary).toEqual({ damageDealt: 5, bestCombo: 3 });
  });

  it('podsumowanie zeruje się po przejściu do następnego wroga', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 5)] });
    const hit = play(battle);

    expect(hit.enemyDefeated).toBe(true);
    expect(hit.summary).toEqual({ damageDealt: 1, bestCombo: 1 });
    expect(hit.battle.summary).toEqual({ damageDealt: 0, bestCombo: 0 });
  });

  it('pudło na 1. słowie nie zmienia podsumowania', () => {
    const battle = play(singleEnemyBattle()).battle;
    const wrong = play(battle, card(), { words: 0, missed: true });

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

  it('seria przechodzi na następnego wroga, ale nie zwiększa obrażeń', () => {
    const battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 5)] });
    const afterSlime = play(battle).battle;
    const hitBat = play(afterSlime);

    expect(hitBat.battle.enemyIndex).toBe(1);
    expect(hitBat.battle.combo).toBe(2);
    expect(hitBat.damage).toBe(1);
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

    const after = playCard(lost, { card: card(), wordsCorrect: 1, missed: false });

    expect(after.battle).toBe(lost);
    expect(after.damage).toBe(0);
    expect(after.cardPlayed).toBe(false);
    expect(after.pauseMs).toBe(0);
  });
});

describe('beginTurn', () => {
  it('zeruje frakcje w nowej turze, a druga karta tej samej frakcji dostaje sojusz', () => {
    const allyCard = card({ damage: 1, ally: { type: 'damage', value: 2 } });
    const first = play(singleEnemyBattle(), card({ faction: 'kowale' }));
    const second = play(first.battle, allyCard);

    expect(second.allyBonus).toBe(true);
    expect(second.damage).toBe(3);

    const nextTurn = beginTurn(first.battle);
    expect(nextTurn.playedFactions).toEqual([]);
    expect(play(nextTurn, allyCard).allyBonus).toBe(false);
  });

  it('maksymalnie 3 słowa na kartę są respektowane', () => {
    const result = play(singleEnemyBattle(), card({ damage: 2 }), { words: 10 });
    expect(result.strength).toBe(MAX_WORDS_PER_CARD);
    expect(result.damage).toBe(6);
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

describe('enemyFlees (W-181)', () => {
  const trio = [enemy('slime', 1), enemy('bat', 3), enemy('spider', 4)];

  it('przechodzi do następnego wroga bez zmiany serc, tarczy i serii', () => {
    const start: BattleState = {
      ...createBattle({ enemies: trio }),
      playerHp: 2,
      shield: 1,
      combo: 4,
      enemyShield: 2,
      enemyActionIndex: 1,
    };
    const after = enemyFlees(start);
    expect(currentEnemy(after).id).toBe('bat');
    expect(after).toMatchObject({ enemyHp: 3, enemyShield: 0, enemyActionIndex: 0 });
    expect(after).toMatchObject({ playerHp: 2, shield: 1, combo: 4, correctAnswers: 0 });
  });

  it('ostatni wróg nie ucieka', () => {
    const last = enemyFlees(enemyFlees(createBattle({ enemies: trio })));
    expect(enemiesRemaining(last)).toBe(1);
    expect(enemyFlees(last)).toBe(last);
  });
});
