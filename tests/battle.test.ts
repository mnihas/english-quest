import { describe, expect, it } from 'vitest';
import rawSentences from '../src/data/sentences.json';
import rawWords from '../src/data/words.json';
import {
  CORRECT_ANSWER_VIEW_MS,
  ENEMY_DEFEATED_VIEW_MS,
  PLAYER_MAX_HP,
  SPECIAL_DAMAGE,
  STREAK_FOR_SPECIAL,
  WRONG_ANSWER_VIEW_MS,
  answerQuestion,
  createBattle,
  currentEnemy,
  pickBattleQuestion,
} from '../src/systems/battle';
import type { BattleState } from '../src/systems/battle';
import { questionById } from '../src/systems/questions';
import type { Question, QuestionKind } from '../src/systems/questions';
import { createRng } from '../src/systems/rng';
import type { Enemy, SentencesData, WordsData } from '../src/systems/types';

const wordsData = rawWords as unknown as WordsData;
const sentencesData = rawSentences as unknown as SentencesData;

const allUnits = [0, 1, 2, 3];

const questionOptions = {
  words: wordsData.words,
  sentences: sentencesData.sentences,
  units: allUnits,
  currentUnit: 3,
};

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
  };
}

/** Pięciu wrogów jak w grze: życie rośnie 1 → 4. */
const ENEMIES: Enemy[] = [
  enemy('slime', 1, 'Śluz'),
  enemy('bat', 2, 'Nietoperz'),
  enemy('spider', 3, 'Pająk'),
  enemy('ghost', 3, 'Duch'),
  enemy('werewolf', 4, 'Wilkołak'),
];

/** Jeden mocny wróg — do sprawdzania serii bez przechodzenia między wrogami. */
function singleEnemyBattle(hp = 12): BattleState {
  return createBattle({ enemies: [enemy('dummy', hp, 'Manekin')] });
}

/** Proste pytanie bez danych — wystarcza do sprawdzania zasad walki. */
function fakeQuestion(id = 'jacket', kind: QuestionKind = 'en-pl'): Question {
  return {
    id,
    kind,
    unit: 3,
    prompt: 'jacket',
    choices: ['jacket', 'a', 'b', 'c'],
    correctIndex: 0,
    en: 'jacket',
    pl: 'kurtka',
  };
}

describe('createBattle', () => {
  it('zaczyna od pierwszego wroga z listy i 5 serc', () => {
    const battle = createBattle({ enemies: ENEMIES });

    expect(currentEnemy(battle).id).toBe('slime');
    expect(battle.enemyIndex).toBe(0);
    expect(battle.enemyHp).toBe(1);
    expect(battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(battle.playerMaxHp).toBe(PLAYER_MAX_HP);
    expect(battle.correctAnswers).toBe(0);
    expect(battle.status).toBe('ongoing');
    expect(battle.review).toEqual([]);
    expect(battle.enemies).toHaveLength(5);
  });

  it('pozwala ustawić inne życie gracza', () => {
    expect(createBattle({ enemies: ENEMIES, playerMaxHp: 2 }).playerHp).toBe(2);
  });

  it('odrzuca pustą listę wrogów i bezsensowne życie gracza', () => {
    expect(() => createBattle({ enemies: [] })).toThrow(RangeError);
    expect(() => createBattle({ enemies: ENEMIES, playerMaxHp: 0 })).toThrow(RangeError);
  });
});

describe('answerQuestion: poprawna odpowiedź', () => {
  it('zabiera wrogowi 1 życie, liczy serię i poprawne odpowiedzi', () => {
    const battle = singleEnemyBattle(12);
    const result = answerQuestion(battle, fakeQuestion(), true);

    expect(result.correct).toBe(true);
    expect(result.damage).toBe(1);
    expect(result.special).toBe(false);
    expect(result.enemyDefeated).toBe(false);
    expect(result.battle.enemyHp).toBe(11);
    expect(result.battle.streak).toBe(1);
    expect(result.battle.correctAnswers).toBe(1);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP);
    expect(result.pauseMs).toBe(CORRECT_ANSWER_VIEW_MS);
  });

  it('nie zmienia starego stanu (nowy obiekt po każdej odpowiedzi)', () => {
    const battle = singleEnemyBattle(12);
    answerQuestion(battle, fakeQuestion(), true);

    expect(battle.enemyHp).toBe(12);
    expect(battle.streak).toBe(0);
    expect(battle.correctAnswers).toBe(0);
  });

  it('trzecia poprawna odpowiedź z rzędu to cios specjalny za 2', () => {
    const battle = singleEnemyBattle(12);
    const question = fakeQuestion();

    const first = answerQuestion(battle, question, true);
    const second = answerQuestion(first.battle, question, true);
    const third = answerQuestion(second.battle, question, true);

    expect([first.damage, second.damage, third.damage]).toEqual([1, 1, SPECIAL_DAMAGE]);
    expect(third.special).toBe(true);
    expect(third.battle.enemyHp).toBe(12 - 1 - 1 - SPECIAL_DAMAGE);
    expect(third.battle.streak).toBe(0);
    expect(third.battle.correctAnswers).toBe(3);
    expect(third.battle.status).toBe('ongoing');
  });

  it('seria liczy się dopiero od trzech (2 poprawne to jeszcze nie cios)', () => {
    const battle = singleEnemyBattle(12);
    const two = answerQuestion(
      answerQuestion(battle, fakeQuestion(), true).battle,
      fakeQuestion(),
      true,
    );

    expect(two.special).toBe(false);
    expect(two.battle.streak).toBe(2);
    expect(STREAK_FOR_SPECIAL).toBe(3);
  });
});

describe('answerQuestion: kolejka wrogów', () => {
  it('po pokonaniu wroga przechodzi do następnego z pełnym życiem', () => {
    const battle = createBattle({ enemies: ENEMIES });
    const result = answerQuestion(battle, fakeQuestion(), true);

    expect(result.enemyDefeated).toBe(true);
    expect(result.status).toBe('ongoing');
    expect(result.battle.enemyIndex).toBe(1);
    expect(currentEnemy(result.battle).id).toBe('bat');
    expect(result.battle.enemyHp).toBe(2);
    expect(result.pauseMs).toBe(ENEMY_DEFEATED_VIEW_MS);
  });

  it('seria przechodzi na następnego wroga (nie zeruje się przy zmianie)', () => {
    const battle = createBattle({ enemies: ENEMIES });
    const afterSlime = answerQuestion(battle, fakeQuestion(), true).battle;

    // Nietoperz ma 2 życia, więc pierwszy cios go nie zabija — seria rośnie dalej.
    const hitBat = answerQuestion(afterSlime, fakeQuestion(), true);

    expect(hitBat.battle.enemyIndex).toBe(1);
    expect(hitBat.battle.enemyHp).toBe(1);
    expect(hitBat.battle.streak).toBe(2);
  });

  it('pokonanie ostatniego wroga kończy runę wygraną', () => {
    let battle = createBattle({ enemies: [enemy('slime', 1), enemy('bat', 2)] });
    battle = answerQuestion(battle, fakeQuestion(), true).battle;
    const finish = answerQuestion(battle, fakeQuestion(), true);
    const second = answerQuestion(finish.battle, fakeQuestion(), true);

    expect(finish.status).toBe('ongoing');
    expect(second.enemyDefeated).toBe(true);
    expect(second.status).toBe('won');
    expect(second.battle.status).toBe('won');
    expect(second.battle.correctAnswers).toBe(3);
  });

  it('serca zostają między wrogami', () => {
    let battle = createBattle({ enemies: ENEMIES });
    battle = answerQuestion(battle, fakeQuestion(), false).battle;
    battle = answerQuestion(battle, fakeQuestion(), true).battle;

    expect(battle.playerHp).toBe(PLAYER_MAX_HP - 1);
    expect(battle.enemyIndex).toBe(1);
  });
});

describe('answerQuestion: błędna odpowiedź', () => {
  it('zabiera serce, zeruje serię i każe czekać 2 sekundy', () => {
    let battle = singleEnemyBattle();
    battle = answerQuestion(battle, fakeQuestion(), true).battle;

    const result = answerQuestion(battle, fakeQuestion(), false);

    expect(result.correct).toBe(false);
    expect(result.damage).toBe(0);
    expect(result.enemyDefeated).toBe(false);
    expect(result.heartsLost).toBe(1);
    expect(result.battle.playerHp).toBe(PLAYER_MAX_HP - 1);
    expect(result.battle.streak).toBe(0);
    expect(result.pauseMs).toBe(WRONG_ANSWER_VIEW_MS);
    // Wymaganie z zadania 1.3: poprawna odpowiedź jest widoczna 2 sekundy.
    expect(WRONG_ANSWER_VIEW_MS).toBe(2000);
  });

  it('odkłada błędne słówko do powtórki', () => {
    const battle = singleEnemyBattle();
    const result = answerQuestion(battle, fakeQuestion('jacket'), false);

    expect(result.battle.review).toEqual([{ id: 'jacket', kind: 'en-pl' }]);
  });

  it('nie dopisuje tego samego słówka dwa razy', () => {
    const battle = singleEnemyBattle();
    const question = fakeQuestion('jacket');

    const once = answerQuestion(battle, question, false);
    const twice = answerQuestion(once.battle, question, false);

    expect(twice.battle.review).toHaveLength(1);
  });

  it('poprawna odpowiedź nie trafia do powtórek', () => {
    const battle = singleEnemyBattle();
    expect(answerQuestion(battle, fakeQuestion(), true).battle.review).toEqual([]);
  });

  it('pięć błędów kończy runę przegraną, mimo wrogów do końca', () => {
    let battle = createBattle({ enemies: ENEMIES });
    for (let i = 0; i < PLAYER_MAX_HP; i += 1) {
      battle = answerQuestion(battle, fakeQuestion(), false).battle;
    }

    expect(battle.playerHp).toBe(0);
    expect(battle.status).toBe('lost');
    expect(battle.enemyIndex).toBe(0);
  });

  it('po końcu runy odpowiedzi nic już nie zmieniają', () => {
    const lost = answerQuestion(
      createBattle({ enemies: [enemy('slime', 1)], playerMaxHp: 1 }),
      fakeQuestion(),
      false,
    );
    const after = answerQuestion(lost.battle, fakeQuestion(), true);

    expect(after.battle).toBe(lost.battle);
    expect(after.damage).toBe(0);
    expect(after.pauseMs).toBe(0);
  });
});

describe('pickBattleQuestion', () => {
  it('najpierw pyta ponownie o słówko, na które była zła odpowiedź', () => {
    const battle = singleEnemyBattle();
    const wrong = questionById(createRng(1), questionOptions, 'jacket', 'en-pl');
    if (wrong === null) throw new Error('brak słówka jacket w danych');

    const after = answerQuestion(battle, wrong, false).battle;
    const picked = pickBattleQuestion(createRng(2), questionOptions, after);

    expect(picked.question.id).toBe('jacket');
    expect(picked.question.kind).toBe('en-pl');
    expect(picked.battle.review).toEqual([]);
  });

  it('powtórka ma te same cztery odpowiedzi co w danych', () => {
    const battle = singleEnemyBattle();
    const wrong = questionById(createRng(3), questionOptions, 'jacket');
    if (wrong === null) throw new Error('brak słówka jacket w danych');

    const picked = pickBattleQuestion(
      createRng(4),
      questionOptions,
      answerQuestion(battle, wrong, false).battle,
    );

    expect(picked.question.choices).toHaveLength(4);
    expect(new Set(picked.question.choices).size).toBe(4);
    expect(picked.question.choices[picked.question.correctIndex]).toBe(
      picked.question.kind === 'pl-en' ? 'jacket' : 'kurtka',
    );
  });

  it('gdy kolejka jest pusta, losuje nowe pytanie', () => {
    const battle = singleEnemyBattle();
    const picked = pickBattleQuestion(createRng(5), questionOptions, battle);

    expect(picked.question.choices).toHaveLength(4);
    expect(picked.battle.review).toEqual([]);
  });

  it('pomija powtórkę, której nie ma już w danych', () => {
    const battle: BattleState = {
      ...singleEnemyBattle(),
      review: [{ id: 'nie-ma-takiego', kind: 'en-pl' }],
    };
    const picked = pickBattleQuestion(createRng(6), questionOptions, battle);

    expect(picked.battle.review).toEqual([]);
    expect(picked.question.choices).toHaveLength(4);
  });
});
