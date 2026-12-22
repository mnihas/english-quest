/**
 * Zasady walki na karty.
 *
 * Gracz ma talię kart akcji (deck.json). W turze dostaje 3 karty, a każda
 * karta ma przypisane słówko. Zagranie karty = poprawna odpowiedź na jej
 * słówko. Błędna odpowiedź oznacza, że karta przepada, a gracz od razu traci
 * 1 punkt ciosu (tarcza pochłania, nadmiar idzie w serce).
 *
 * Zasady:
 * - poprawna odpowiedź zadaje obrażenia karty (plus efekty i bonus sojuszu),
 * - błędna odpowiedź zabiera 1 punkt ciosu (tarcza pochłania) i zeruje serię,
 * - odpowiedź w ciągu 3 sekund to KRYTYK: podwójne obrażenia,
 * - tarcza pochłania ciosy wroga (jeden punkt = jeden cios),
 * - uzdrowienie nie przekracza maksymalnej liczby serc,
 * - pokonanie ostatniego wroga kończy runę wygraną, 0 serc = przegrana.
 *
 * Cały moduł to czysty TypeScript bez Phasera, więc da się go testować.
 */

import { EMPTY_BATTLE_SUMMARY, afterHit } from './summary';
import type { BattleSummary } from './summary';
import type { CardEffect, Enemy, FactionId } from './types';

/** Ile serc ma gracz na początku runy. */
export const PLAYER_MAX_HP = 5;

/** Odpowiedź w tym czasie (ms) liczy się jako KRYTYK. */
export const CRITIC_WINDOW_MS = 3000;

/** Ile punktów ciosu zabiera pomyłka (tarcza pochłania, nadmiar idzie w serce). */
export const WRONG_ANSWER_HIT = 1;

/** Maksymalny mnożnik combo (x4). */
export const MAX_COMBO_MULTIPLIER = 4;

/** Pauzy po odpowiedzi — scena czeka tyle, zanim pokaże następną kartę. */
export const CORRECT_ANSWER_VIEW_MS = 700;
export const CRITIC_ANSWER_VIEW_MS = 950;
export const WRONG_ANSWER_VIEW_MS = 2000;
export const ENEMY_DEFEATED_VIEW_MS = 1400;

export type BattleStatus = 'ongoing' | 'won' | 'lost';

/** Cały stan runy. Nowy obiekt po każdej odpowiedzi (bez zmieniania w miejscu). */
export interface BattleState {
  /** Wrogowie w kolejności walk. */
  readonly enemies: readonly Enemy[];
  /** Indeks wroga, z którym teraz walczymy (0 = pierwszy). */
  readonly enemyIndex: number;
  /** Ile życia zostało bieżącemu wrogowi. */
  readonly enemyHp: number;
  readonly playerHp: number;
  readonly playerMaxHp: number;
  /** Ile ciosów wroga pochłonie tarcza (każdy punkt = jeden cios). */
  readonly shield: number;
  /**
   * Tarcza wroga z akcji „block” — pochłania obrażenia gracza w następnej
   * turze gracza, a na początku tury wroga zeruje się.
   */
  readonly enemyShield: number;
  /** Indeks następnej akcji wroga w jego liście `actions` (idzie w pętli). */
  readonly enemyActionIndex: number;
  /** Ile poprawnych odpowiedzi z rzędu (pomyłka zeruje). */
  readonly combo: number;
  /** Najdłuższa seria w tej runie — kandydat na rekord. */
  readonly maxCombo: number;
  /** Ile poprawnych odpowiedzi w całej runie. */
  readonly correctAnswers: number;
  /** Frakcje kart zagranych w tej turze (dla bonusu sojuszu). */
  readonly playedFactions: readonly FactionId[];
  /** Podsumowanie bieżącej walki — zeruje się przy zmianie wroga. */
  readonly summary: BattleSummary;
  readonly status: BattleStatus;
}

export interface BattleConfig {
  /** Wrogowie w kolejności walk (z enemies.json). Lista nie może być pusta. */
  enemies: readonly Enemy[];
  /** Życie gracza; domyślnie PLAYER_MAX_HP (5). */
  playerMaxHp?: number;
}

/** Tworzy nową runę: pełne serca i pierwszy wróg z listy. */
export function createBattle(config: BattleConfig): BattleState {
  const playerMaxHp = config.playerMaxHp ?? PLAYER_MAX_HP;

  if (!Array.isArray(config.enemies) || config.enemies.length === 0) {
    throw new RangeError('battle: pusta lista wrogów');
  }
  if (!Number.isInteger(playerMaxHp) || playerMaxHp <= 0) {
    throw new RangeError(`battle: złe życie gracza ${String(playerMaxHp)}`);
  }

  const first = config.enemies[0]!;
  if (!Number.isInteger(first.hp) || first.hp <= 0) {
    throw new RangeError(`battle: złe życie wroga ${String(first.hp)}`);
  }

  return {
    enemies: config.enemies,
    enemyIndex: 0,
    enemyHp: first.hp,
    playerHp: playerMaxHp,
    playerMaxHp,
    shield: 0,
    enemyShield: 0,
    enemyActionIndex: 0,
    combo: 0,
    maxCombo: 0,
    correctAnswers: 0,
    playedFactions: [],
    summary: EMPTY_BATTLE_SUMMARY,
    status: 'ongoing',
  };
}

/** Wróg, z którym teraz walczymy. */
export function currentEnemy(battle: BattleState): Enemy {
  return battle.enemies[battle.enemyIndex]!;
}

/**
 * Ilu wrogów zostało jeszcze do pokonania w tej runie, łącznie z obecnym (W-81).
 * Po pokonaniu ostatniego wroga zwraca 0.
 */
export function enemiesRemaining(battle: BattleState): number {
  if (battle.status === 'won') return 0;
  return Math.max(0, battle.enemies.length - battle.enemyIndex);
}

/** Mnożnik obrażeń za serię: 1 → x1, 2 → x2, 3 → x3, 4 i więcej → x4. */
export function comboMultiplier(combo: number): number {
  if (combo >= MAX_COMBO_MULTIPLIER) return MAX_COMBO_MULTIPLIER;
  if (combo >= 3) return 3;
  if (combo >= 2) return 2;
  return 1;
}

/** Czy w tej turze zagrano już kartę tej frakcji (bonus sojuszu). */
export function hasAllyBonus(battle: BattleState, card: { faction: FactionId }): boolean {
  return battle.playedFactions.includes(card.faction);
}

/** Zeruje frakcje zagrane w poprzedniej turze — wołane przy dobraniu ręki. */
export function beginTurn(battle: BattleState): BattleState {
  if (battle.playedFactions.length === 0) return battle;
  return { ...battle, playedFactions: [] };
}

export interface CardPlay {
  /** Karta, którą gracz właśnie zagrał (albo która przepadła). */
  readonly card: {
    damage: number;
    faction: FactionId;
    effect: CardEffect | null;
    ally: CardEffect | null;
  };
  /** Czy odpowiedź na słówko karty była poprawna. */
  readonly correct: boolean;
  /** Ile milisekund gracz myślał nad odpowiedzią. */
  readonly answerMs: number;
}

export interface CardPlayResult {
  readonly battle: BattleState;
  readonly correct: boolean;
  /** Ile życia stracił wróg (0 przy pomyłce albo karcie bez obrażeń). */
  readonly damage: number;
  /** Czy padł KRYTYK (odpowiedź w ciągu 3 sekund). */
  readonly critic: boolean;
  /** Mnożnik serii użyty w tym ciosie (x1–x4). */
  readonly comboMultiplier: number;
  /** Czy zadziałał bonus sojuszu (druga karta tej frakcji w turze). */
  readonly allyBonus: boolean;
  /** Ile serc gracz odzyskał (0, gdy był pełny). */
  readonly healed: number;
  /** Ile punktów tarczy doszło. */
  readonly shieldGained: number;
  /** Ile serc gracz stracił (przy pomyłce, po uwzględnieniu tarczy). */
  readonly heartsLost: number;
  /** Ile kart gracz ma dobrać dzięki efektowi. */
  readonly drawCount: number;
  /** Ile punktów tarczy wroga pochłonęło ten cios. */
  readonly enemyShieldAbsorbed: number;
  /** Czy ten cios pokonał wroga (przechodzimy do następnego albo kończymy runę). */
  readonly enemyDefeated: boolean;
  /** Podsumowanie walki, której dotyczyło to zagranie. */
  readonly summary: BattleSummary;
  readonly status: BattleStatus;
  /** Ile milisekund scena ma czekać przed następną kartą. */
  readonly pauseMs: number;
}

/** Wynik bez zmian — gdy runa już się skończyła. */
function unchanged(battle: BattleState, correct: boolean): CardPlayResult {
  return {
    battle,
    correct,
    damage: 0,
    critic: false,
    comboMultiplier: 1,
    allyBonus: false,
    healed: 0,
    shieldGained: 0,
    heartsLost: 0,
    drawCount: 0,
    enemyShieldAbsorbed: 0,
    enemyDefeated: false,
    summary: battle.summary,
    status: battle.status,
    pauseMs: 0,
  };
}

/**
 * Rozlicza zagranie jednej karty.
 *
 * Gdy runa już się skończyła, nic nie zmienia (zwraca ten sam stan i zera).
 */
export function playCard(battle: BattleState, play: CardPlay): CardPlayResult {
  if (battle.status !== 'ongoing') {
    return unchanged(battle, play.correct);
  }

  const answerMs = Number.isFinite(play.answerMs)
    ? Math.max(0, play.answerMs)
    : Number.POSITIVE_INFINITY;
  const critic = play.correct && answerMs <= CRITIC_WINDOW_MS;

  if (!play.correct) {
    // Pudło od razu zabiera 1 punkt ciosu: najpierw pochłania go tarcza,
    // a nadmiar odbiera serce. Karta zostaje w ręce zablokowana do końca
    // tury (deck.blockCard), a osobna tura wroga (combat.resolveEnemyTurn)
    // działa tak jak wcześniej.
    const shieldAbsorbed = Math.min(battle.shield, WRONG_ANSWER_HIT);
    const remaining = WRONG_ANSWER_HIT - shieldAbsorbed;
    const playerHp = Math.max(0, battle.playerHp - remaining);
    const heartsLost = battle.playerHp - playerHp;
    const status: BattleStatus = playerHp === 0 ? 'lost' : battle.status;

    return {
      battle: {
        ...battle,
        playerHp,
        shield: battle.shield - shieldAbsorbed,
        combo: 0,
        status,
      },
      correct: false,
      damage: 0,
      critic: false,
      comboMultiplier: 1,
      allyBonus: false,
      healed: 0,
      shieldGained: 0,
      heartsLost,
      drawCount: 0,
      enemyShieldAbsorbed: 0,
      enemyDefeated: false,
      summary: battle.summary,
      status,
      pauseMs: WRONG_ANSWER_VIEW_MS,
    };
  }

  const allyBonus = hasAllyBonus(battle, play.card);
  const effects: CardEffect[] = [];
  if (play.card.effect !== null) effects.push(play.card.effect);
  if (allyBonus && play.card.ally !== null) effects.push(play.card.ally);

  let bonusDamage = 0;
  let heal = 0;
  let shieldGained = 0;
  let drawCount = 0;

  for (const effect of effects) {
    switch (effect.type) {
      case 'damage':
        bonusDamage += Math.max(0, effect.value);
        break;
      case 'heart':
        heal += Math.max(0, effect.value);
        break;
      case 'shield':
        shieldGained += Math.max(0, effect.value);
        break;
      case 'draw':
        drawCount += Math.max(0, effect.value);
        break;
    }
  }

  const combo = battle.combo + 1;
  const multiplier = comboMultiplier(combo);
  const baseDamage = Math.max(0, Math.round(play.card.damage)) + bonusDamage;
  const damage = baseDamage * multiplier * (critic ? 2 : 1);

  // Tarcza wroga (z akcji „block”) pochłania część ciosu; nadmiar idzie w życie.
  const enemyShieldAbsorbed = Math.min(battle.enemyShield, damage);
  const netDamage = damage - enemyShieldAbsorbed;
  const hitSummary = afterHit(battle.summary, netDamage, combo);
  let stateSummary = hitSummary;

  const playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
  const healed = playerHp - battle.playerHp;
  const shield = battle.shield + shieldGained;

  let enemyShield = battle.enemyShield - enemyShieldAbsorbed;
  let enemyHp = Math.max(0, battle.enemyHp - netDamage);
  let enemyIndex = battle.enemyIndex;
  let enemyActionIndex = battle.enemyActionIndex;
  let status: BattleStatus = 'ongoing';
  let enemyDefeated = false;

  if (enemyHp === 0) {
    enemyDefeated = true;
    const next = battle.enemies[enemyIndex + 1];

    if (next !== undefined) {
      enemyIndex += 1;
      enemyHp = next.hp;
      // Nowy wróg zaczyna swoją listę akcji od początku, bez tarczy.
      enemyShield = 0;
      enemyActionIndex = 0;
      // Nowa walka ma własne podsumowanie; ekran nagrody dostaje `hitSummary`.
      stateSummary = EMPTY_BATTLE_SUMMARY;
    } else {
      status = 'won';
    }
  }

  const playedFactions = battle.playedFactions.includes(play.card.faction)
    ? battle.playedFactions
    : [...battle.playedFactions, play.card.faction];

  return {
    battle: {
      ...battle,
      enemyIndex,
      enemyHp,
      playerHp,
      shield,
      enemyShield,
      enemyActionIndex,
      combo,
      maxCombo: Math.max(battle.maxCombo, combo),
      correctAnswers: battle.correctAnswers + 1,
      playedFactions,
      summary: stateSummary,
      status,
    },
    correct: true,
    damage,
    critic,
    comboMultiplier: multiplier,
    allyBonus,
    healed,
    shieldGained,
    heartsLost: 0,
    drawCount,
    enemyShieldAbsorbed,
    enemyDefeated,
    summary: hitSummary,
    status,
    pauseMs: enemyDefeated
      ? ENEMY_DEFEATED_VIEW_MS
      : critic
        ? CRITIC_ANSWER_VIEW_MS
        : CORRECT_ANSWER_VIEW_MS,
  };
}
