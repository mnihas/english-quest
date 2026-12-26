/**
 * Zasady walki na karty.
 *
 * Gracz ma talię kart akcji (deck.json). W turze dostaje 3 karty, a każda
 * karta ma przypisane słówko. Zagranie karty = poprawne odpowiedzi na jej
 * słowa (W-85):
 * - po każdym trafionym słowie gracz wybiera: „Uderz” (karta działa od razu)
 *   albo „Ryzykuj” (kolejne słowo, mocniejsza karta),
 * - na jednej karcie są najwyżej 3 słowa; siła karty to x1, x2, x3,
 * - pudło na 1. słowie blokuje kartę i zabiera 1 punkt ciosu (W-6, W-19),
 * - pudło przy ryzyku zabiera 1 punkt ciosu, a karta działa z siłą x1;
 *   gdy ten punkt zabrał ostatnie serce, przegrana i karta nie działa.
 *
 * Seria dobrych odpowiedzi nie mnoży już obrażeń — zostaje licznikiem
 * „Seria: N” i rekordem (W-40). KRYTYK to +1 obrażeń (po mnożniku, raz na
 * kartę), gdy odpowiedź na już poznane słowo padła w ciągu 3 sekund.
 *
 * Cały moduł to czysty TypeScript bez Phasera, więc da się go testować.
 */

import { EMPTY_BATTLE_SUMMARY, afterHit } from './summary';
import type { BattleSummary } from './summary';
import type { WordProgressMap } from './difficulty';
import type { CardEffect, Enemy, FactionId } from './types';

/** Ile serc ma gracz na początku runy. */
export const PLAYER_MAX_HP = 5;

/** Odpowiedź w tym czasie (ms) na już poznane słowo liczy się jako KRYTYK. */
export const CRITIC_WINDOW_MS = 3000;

/** Premia obrażeń za KRYTYK (dodawana po mnożniku, raz na kartę). */
export const CRITIC_BONUS = 1;

/** Ile punktów ciosu zabiera pomyłka (tarcza pochłania, nadmiar idzie w serce). */
export const WRONG_ANSWER_HIT = 1;

/** Najwyżej tyle słów na jednej karcie (siła x1, x2, x3). */
export const MAX_WORDS_PER_CARD = 3;

/** Pauzy po odpowiedzi — scena czeka tyle, zanim pokaże następną kartę. */
export const CORRECT_ANSWER_VIEW_MS = 700;
export const CRITIC_ANSWER_VIEW_MS = 950;
/** Po pudle para słów jest widoczna co najmniej tyle (W-87). */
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

/**
 * Czy słowo jest już poznane: gracz wcześniej odpowiedział na nie dobrze
 * i ostatnia odpowiedź była dobra (W-85, warunek KRYTYKA).
 */
export function isKnownWord(progress: WordProgressMap, wordId: string): boolean {
  const entry = progress[wordId];
  return entry !== undefined && entry.lastWrong === false && entry.streak > 0;
}

/** Czy odpowiedź kwalifikuje się do KRYTYKA: szybka i na już poznane słowo. */
export function isCriticAnswer(
  progress: WordProgressMap,
  wordId: string,
  answerMs: number,
): boolean {
  if (!Number.isFinite(answerMs) || answerMs < 0 || answerMs > CRITIC_WINDOW_MS) {
    return false;
  }
  return isKnownWord(progress, wordId);
}

/** Czy w tej turze zagrano już kartę tej frakcji (bonus sojuszu). */
export function hasAllyBonus(battle: BattleState, card: { faction: FactionId }): boolean {
  return battle.playedFactions.includes(card.faction);
}

/**
 * Bieżący wróg ucieka bez walki (W-181), więc czeka już następny. Ostatni wróg
 * nie ucieka: finał gracz zawsze rozgrywa sam.
 */
export function enemyFlees(battle: BattleState): BattleState {
  const next = battle.enemies[battle.enemyIndex + 1];
  if (battle.status !== 'ongoing' || next === undefined) return battle;
  return {
    ...battle,
    enemyIndex: battle.enemyIndex + 1,
    enemyHp: next.hp,
    enemyShield: 0,
    enemyActionIndex: 0,
    summary: EMPTY_BATTLE_SUMMARY,
  };
}

/** Zeruje frakcje zagrane w poprzedniej turze — wołane przy dobraniu ręki. */
export function beginTurn(battle: BattleState): BattleState {
  if (battle.playedFactions.length === 0) return battle;
  return { ...battle, playedFactions: [] };
}

/** Karta w kształcie potrzebnym do policzenia efektów (bez pól wizualnych). */
export interface PlayableCard {
  damage: number;
  faction: FactionId;
  effect: CardEffect | null;
  ally: CardEffect | null;
}

/** Efekty karty po mnożniku siły (x1–x3), premii sojuszu i KRYTYKU. */
export interface CardEffectTotals {
  /** Wszystkie obrażenia przed pochłonięciem przez tarczę wroga. */
  readonly damage: number;
  /** Ile serc gracz odzyska (przed ograniczeniem do maksimum). */
  readonly heal: number;
  /** Ile punktów tarczy gracz dostanie. */
  readonly shield: number;
  /** Ile kart dobrać. */
  readonly draw: number;
  /** Czy zadziałał bonus sojuszu. */
  readonly allyBonus: boolean;
}

function clampStrength(strength: number | undefined): number {
  const value = strength ?? 1;
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_WORDS_PER_CARD, Math.max(1, Math.round(value)));
}

/**
 * Liczy działanie karty dla danej siły (1–3 trafione słowa) i KRYTYKA.
 * Mnożnik siły działa na wszystkie efekty razem z premią sojuszu.
 * KRYTYK dodaje +1 obrażeń po mnożniku (tylko karcie z obrażeniami, raz).
 */
export function cardEffectTotals(
  battle: BattleState,
  card: PlayableCard,
  strength = 1,
  critic = false,
): CardEffectTotals {
  const power = clampStrength(strength);
  const allyBonus = hasAllyBonus(battle, card);
  const effects: CardEffect[] = [];
  if (card.effect !== null) effects.push(card.effect);
  if (allyBonus && card.ally !== null) effects.push(card.ally);

  let bonusDamage = 0;
  let heal = 0;
  let shield = 0;
  let draw = 0;

  for (const effect of effects) {
    const value = Math.max(0, effect.value);
    switch (effect.type) {
      case 'damage':
        bonusDamage += value;
        break;
      case 'heart':
        heal += value;
        break;
      case 'shield':
        shield += value;
        break;
      case 'draw':
        draw += value;
        break;
    }
  }

  const baseDamage = Math.max(0, Math.round(card.damage)) + bonusDamage;
  const scaledDamage = baseDamage * power;
  const damage = scaledDamage > 0 && critic ? scaledDamage + CRITIC_BONUS : scaledDamage;

  return {
    damage,
    heal: heal * power,
    shield: shield * power,
    draw: draw * power,
    allyBonus,
  };
}

export interface CardPlay {
  /** Karta, którą gracz rozlicza. */
  readonly card: PlayableCard;
  /** Ile słów na karcie gracz trafił (0–3). */
  readonly wordsCorrect: number;
  /** Czy gracz pomylił się na którymś słowie karty. */
  readonly missed: boolean;
  /** Czy na karcie padł KRYTYK (szybka odpowiedź na poznane słowo). */
  readonly critic?: boolean;
  /**
   * Zostawione dla czytelności starszych wywołań — dziś KRYTYK liczy scena
   * i przekazuje w polu `critic`.
   */
  readonly answerMs?: number;
  /** Dziś karta nie ma osobnego pola `correct`; zostaje dla zgodności. */
  readonly correct?: boolean;
}

export interface CardPlayResult {
  readonly battle: BattleState;
  /** Czy karta zagrała bez pudła (wszystkie wybrane słowa trafione). */
  readonly correct: boolean;
  /** Czy karta w ogóle zadziałała (przy pudle na 1. słowie albo przegranej — nie). */
  readonly cardPlayed: boolean;
  /** Siła użyta do policzenia efektów (x1–x3; 0, gdy karta nie zadziałała). */
  readonly strength: number;
  /** Ile życia stracił wróg (0, gdy karta nie działała albo bez obrażeń). */
  readonly damage: number;
  /** Czy padł KRYTYK (szybka odpowiedź na już poznane słowo). */
  readonly critic: boolean;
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
    cardPlayed: false,
    strength: 0,
    damage: 0,
    critic: false,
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

/** Klampuje liczbę trafionych słów do 0–3. */
function clampWords(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_WORDS_PER_CARD, Math.max(0, Math.floor(value)));
}

/** Zabiera 1 punkt ciosu (tarcza, potem serce) i zwraca nowe wartości. */
function applyWrongAnswerHit(battle: BattleState): {
  shield: number;
  playerHp: number;
  heartsLost: number;
} {
  const shieldAbsorbed = Math.min(battle.shield, WRONG_ANSWER_HIT);
  const remaining = WRONG_ANSWER_HIT - shieldAbsorbed;
  const playerHp = Math.max(0, battle.playerHp - remaining);
  return {
    shield: battle.shield - shieldAbsorbed,
    playerHp,
    heartsLost: battle.playerHp - playerHp,
  };
}

/**
 * Rozlicza jedną kartę po zakończeniu odpowiadania na jej słowa (W-85).
 *
 * - Bez pudła: karta działa z siłą = liczba trafionych słów (x1–x3),
 *   seria rośnie o liczbę trafionych słów.
 * - Pudło na 1. słowie (`wordsCorrect = 0`): karta nie działa, 1 punkt ciosu,
 *   seria spada do zera.
 * - Pudło przy ryzyku (`wordsCorrect >= 1`): 1 punkt ciosu, seria spada do
 *   zera, a jeśli gracz żyje — karta działa z siłą x1 (bez KRYTYKA).
 *
 * Gdy runa już się skończyła, nic nie zmienia (zwraca ten sam stan i zera).
 */
export function playCard(battle: BattleState, play: CardPlay): CardPlayResult {
  const allCorrect = !play.missed;
  if (battle.status !== 'ongoing') {
    return unchanged(battle, allCorrect);
  }

  const wordsCorrect = clampWords(play.wordsCorrect);
  const critic = allCorrect && wordsCorrect > 0 && play.critic === true;
  const streakWithWords = battle.combo + wordsCorrect;

  // --- Pudło: najpierw 1 punkt ciosu (tarcza, potem serce) ---
  if (play.missed) {
    const hit = applyWrongAnswerHit(battle);
    const status: BattleStatus = hit.playerHp === 0 ? 'lost' : battle.status;
    const maxCombo = Math.max(battle.maxCombo, streakWithWords);
    const correctAnswers = battle.correctAnswers + wordsCorrect;

    // Pudło na 1. słowie albo ostatnie serce: karta nie działa.
    if (wordsCorrect === 0 || status === 'lost') {
      return {
        battle: {
          ...battle,
          playerHp: hit.playerHp,
          shield: hit.shield,
          combo: 0,
          maxCombo,
          correctAnswers,
          status,
        },
        correct: false,
        cardPlayed: false,
        strength: 0,
        damage: 0,
        critic: false,
        allyBonus: false,
        healed: 0,
        shieldGained: 0,
        heartsLost: hit.heartsLost,
        drawCount: 0,
        enemyShieldAbsorbed: 0,
        enemyDefeated: false,
        summary: battle.summary,
        status,
        pauseMs: WRONG_ANSWER_VIEW_MS,
      };
    }

    // Pudło przy ryzyku: karta działa z siłą x1, bez premii za ryzyko i bez KRYTYKA.
    const totals = cardEffectTotals(battle, play.card, 1, false);
    const applied = applyCardEffects(battle, play.card, totals, 1, {
      playerHp: hit.playerHp,
      shield: hit.shield,
      combo: 0,
      maxCombo,
      correctAnswers,
      status,
    });

    return {
      ...applied,
      correct: false,
      critic: false,
      heartsLost: hit.heartsLost,
      pauseMs: WRONG_ANSWER_VIEW_MS,
    };
  }

  // --- Wszystkie wybrane słowa trafione: karta działa z siłą x1–x3 ---
  const strength = clampStrength(wordsCorrect === 0 ? 1 : wordsCorrect);
  const totals = cardEffectTotals(battle, play.card, strength, critic);
  // KRYTYK daje +1 tylko karcie, która naprawdę zadaje obrażenia.
  const effectiveCritic = critic && totals.damage > 0;
  const applied = applyCardEffects(battle, play.card, totals, strength, {
    playerHp: battle.playerHp,
    shield: battle.shield,
    combo: streakWithWords,
    maxCombo: Math.max(battle.maxCombo, streakWithWords),
    correctAnswers: battle.correctAnswers + (wordsCorrect === 0 ? 1 : wordsCorrect),
    status: battle.status,
  });

  return {
    ...applied,
    correct: true,
    critic: effectiveCritic,
    heartsLost: 0,
    pauseMs: applied.enemyDefeated
      ? ENEMY_DEFEATED_VIEW_MS
      : effectiveCritic
        ? CRITIC_ANSWER_VIEW_MS
        : CORRECT_ANSWER_VIEW_MS,
  };
}

interface AppliedBase {
  playerHp: number;
  shield: number;
  combo: number;
  maxCombo: number;
  correctAnswers: number;
  status: BattleStatus;
}

/** Wspólna część stosowania efektów karty (już przeliczonych przez siłę). */
function applyCardEffects(
  battle: BattleState,
  card: PlayableCard,
  totals: CardEffectTotals,
  strength: number,
  base: AppliedBase,
): Omit<CardPlayResult, 'correct' | 'critic' | 'heartsLost' | 'pauseMs'> {
  const damage = totals.damage;

  // Tarcza wroga (z akcji „block”) pochłania część ciosu; nadmiar idzie w życie.
  const enemyShieldAbsorbed = Math.min(battle.enemyShield, damage);
  const netDamage = damage - enemyShieldAbsorbed;
  const hitSummary = afterHit(battle.summary, netDamage, base.combo);
  let stateSummary = hitSummary;

  const playerHp = Math.min(battle.playerMaxHp, base.playerHp + totals.heal);
  const healed = playerHp - base.playerHp;
  const shield = base.shield + totals.shield;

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

  const playedFactions = battle.playedFactions.includes(card.faction)
    ? battle.playedFactions
    : [...battle.playedFactions, card.faction];

  return {
    battle: {
      ...battle,
      enemyIndex,
      enemyHp,
      playerHp,
      shield,
      enemyShield,
      enemyActionIndex,
      combo: base.combo,
      maxCombo: base.maxCombo,
      correctAnswers: base.correctAnswers,
      playedFactions,
      summary: stateSummary,
      status,
    },
    cardPlayed: true,
    strength,
    damage,
    allyBonus: totals.allyBonus,
    healed,
    shieldGained: totals.shield,
    drawCount: totals.draw,
    enemyShieldAbsorbed,
    enemyDefeated,
    summary: hitSummary,
    status,
  };
}
