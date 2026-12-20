/**
 * Zasady walki.
 *
 * Cała logika bez Phasera: stan walki, obrażenia, serca, serie poprawnych
 * odpowiedzi i kolejka powtórek. Scena Battle tylko woła te funkcje i rysuje
 * wynik, więc wszystko da się przetestować w Vitest.
 *
 * Zasady:
 * - gracz ma 5 serc, wróg tyle, ile poda scena (na razie 12),
 * - poprawna odpowiedź = 1 obrażenie dla wroga,
 * - błędna odpowiedź = 1 serce mniej i powtórka tego słówka w kolejnych pytaniach,
 * - 3 poprawne odpowiedzi z rzędu = cios specjalny za 2 obrażenia.
 */

import { pickQuestion, questionById } from './questions';
import type { Question, QuestionKind, QuestionOptions } from './questions';
import type { Rng } from './rng';

/** Ile serc ma gracz na początku walki. */
export const PLAYER_MAX_HP = 5;

/** Ile poprawnych odpowiedzi z rzędu daje cios specjalny. */
export const STREAK_FOR_SPECIAL = 3;

/** Obrażenia zwykłego ataku i ciosu specjalnego. */
export const NORMAL_DAMAGE = 1;
export const SPECIAL_DAMAGE = 2;

/** Ile scena czeka po odpowiedzi (ms): przy błędzie dłużej, żeby przeczytać poprawną. */
export const CORRECT_ANSWER_VIEW_MS = 700;
export const SPECIAL_ANSWER_VIEW_MS = 1100;
export const WRONG_ANSWER_VIEW_MS = 2000;

/** Czy walka trwa, czy już się skończyła. */
export type BattleStatus = 'ongoing' | 'won' | 'lost';

/** Pytanie odłożone do powtórki po błędnej odpowiedzi. */
export interface ReviewItem {
  /** id słówka z words.json albo zdania z sentences.json. */
  id: string;
  /** Typ pytania — powtórka wygląda tak samo jak pytanie, na które było źle. */
  kind: QuestionKind;
}

/** Cały stan jednej walki. Nowy obiekt po każdej odpowiedzi (bez zmieniania w miejscu). */
export interface BattleState {
  readonly playerHp: number;
  readonly playerMaxHp: number;
  readonly enemyHp: number;
  readonly enemyMaxHp: number;
  /** Ile poprawnych odpowiedzi z rzędu (zerowane po błędzie i po ciosie specjalnym). */
  readonly streak: number;
  readonly status: BattleStatus;
  /** Pytania do powtórki, w kolejności zgłoszenia. */
  readonly review: readonly ReviewItem[];
}

export interface BattleConfig {
  /** Życie wroga na start, np. 12. */
  enemyMaxHp: number;
  /** Życie gracza; domyślnie PLAYER_MAX_HP (5). */
  playerMaxHp?: number;
}

/** Tworzy nową walkę: pełne serca i pełne życie wroga. */
export function createBattle(config: BattleConfig): BattleState {
  const playerMaxHp = config.playerMaxHp ?? PLAYER_MAX_HP;

  if (!Number.isInteger(config.enemyMaxHp) || config.enemyMaxHp <= 0) {
    throw new RangeError(`battle: złe życie wroga ${String(config.enemyMaxHp)}`);
  }
  if (!Number.isInteger(playerMaxHp) || playerMaxHp <= 0) {
    throw new RangeError(`battle: złe życie gracza ${String(playerMaxHp)}`);
  }

  return {
    playerHp: playerMaxHp,
    playerMaxHp,
    enemyHp: config.enemyMaxHp,
    enemyMaxHp: config.enemyMaxHp,
    streak: 0,
    status: 'ongoing',
    review: [],
  };
}

/** Wynik jednej odpowiedzi — co pokazać i jak długo czekać przed następnym pytaniem. */
export interface AnswerResult {
  /** Nowy stan walki. */
  readonly battle: BattleState;
  readonly correct: boolean;
  /** Ile życia stracił wróg (0 przy błędzie). */
  readonly damage: number;
  /** Czy to był cios specjalny po trzech poprawnych z rzędu. */
  readonly special: boolean;
  /** Ile serc stracił gracz (0 przy poprawnej odpowiedzi). */
  readonly heartsLost: number;
  readonly status: BattleStatus;
  /** Ile milisekund scena ma czekać przed następnym pytaniem. */
  readonly pauseMs: number;
}

/**
 * Rozlicza odpowiedź na pytanie.
 *
 * Gdy walka już się skończyła, nic nie zmienia (zwraca ten sam stan i zero obrażeń).
 */
export function answerQuestion(
  battle: BattleState,
  question: Question,
  isCorrect: boolean,
): AnswerResult {
  if (battle.status !== 'ongoing') {
    return {
      battle,
      correct: isCorrect,
      damage: 0,
      special: false,
      heartsLost: 0,
      status: battle.status,
      pauseMs: 0,
    };
  }

  if (isCorrect) {
    const streak = battle.streak + 1;
    const special = streak >= STREAK_FOR_SPECIAL;
    const damage = special ? SPECIAL_DAMAGE : NORMAL_DAMAGE;
    const enemyHp = Math.max(0, battle.enemyHp - damage);
    const status: BattleStatus = enemyHp === 0 ? 'won' : 'ongoing';

    return {
      battle: {
        ...battle,
        enemyHp,
        streak: special ? 0 : streak,
        status,
      },
      correct: true,
      damage,
      special,
      heartsLost: 0,
      status,
      pauseMs: special ? SPECIAL_ANSWER_VIEW_MS : CORRECT_ANSWER_VIEW_MS,
    };
  }

  const playerHp = Math.max(0, battle.playerHp - 1);
  const status: BattleStatus = playerHp === 0 ? 'lost' : 'ongoing';

  return {
    battle: {
      ...battle,
      playerHp,
      streak: 0,
      status,
      review: addToReview(battle.review, question),
    },
    correct: false,
    damage: 0,
    special: false,
    heartsLost: 1,
    status,
    pauseMs: WRONG_ANSWER_VIEW_MS,
  };
}

/** Dopisuje pytanie do kolejki powtórek, bez duplikatów. */
function addToReview(review: readonly ReviewItem[], question: Question): ReviewItem[] {
  if (review.some((item) => item.id === question.id)) {
    return review.slice();
  }
  return [...review, { id: question.id, kind: question.kind }];
}

export type PickBattleQuestionOptions = QuestionOptions;

/** Pytanie dla sceny plus stan walki po zdjęciu go z kolejki powtórek. */
export interface BattleQuestion {
  readonly battle: BattleState;
  readonly question: Question;
}

/**
 * Wybiera następne pytanie.
 *
 * Najpierw idą powtórki (słówka i zdania, na które dziecko odpowiedziało źle,
 * pytane jeszcze raz w tej samej formie). Dopiero gdy kolejka jest pusta,
 * losujemy nowe pytanie z `questions.ts`.
 */
export function pickBattleQuestion(
  rng: Rng,
  options: PickBattleQuestionOptions,
  battle: BattleState,
): BattleQuestion {
  let review = battle.review.slice();

  while (review.length > 0) {
    const item = review[0]!;
    review = review.slice(1);

    const question = questionById(rng, options, item.id, item.kind);
    if (question !== null) {
      return { battle: { ...battle, review }, question };
    }
    // Wpis zniknął z danych (np. po podmianie words.json) — pomijamy powtórkę.
  }

  return { battle: { ...battle, review }, question: pickQuestion(rng, options) };
}
