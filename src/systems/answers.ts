/**
 * Jedno miejsce, w którym każda gra zapisuje odpowiedzi gracza: stopnie
 * słówek (W-96) i tydzień na ekranie „Postępy” (W-110). Bez Phasera.
 */

import type { SaveData } from './save';
import { addRightAnswer } from './stats';
import { localDateKey, recordWordAnswer, type GameId } from './wordStages';

export interface AnswerReport {
  readonly game: GameId;
  /** Id słówek, na które gracz odpowiedział dobrze. */
  readonly right?: readonly string[];
  /** Id słówek, które sprawiły kłopot. */
  readonly wrong?: readonly string[];
  /** Czy dolicza jedną dobrą odpowiedź do dzisiejszego dnia. */
  readonly countsToday?: boolean;
  /** Lokalna data `YYYY-MM-DD`; domyślnie dzisiaj. */
  readonly date?: string;
}

/** Nowe słówka i dni po odpowiedzi; wynik wkłada się prosto do zapisu. */
export function recordAnswers(
  save: Pick<SaveData, 'words' | 'days'>,
  report: AnswerReport,
): Pick<SaveData, 'words' | 'days'> {
  const { game, right = [], wrong = [], countsToday = false } = report;
  const date = report.date ?? localDateKey(new Date());
  let { words, days } = save;
  for (const id of right) words = recordWordAnswer(words, id, true, game, date);
  for (const id of wrong) words = recordWordAnswer(words, id, false, game, date);
  if (countsToday) days = addRightAnswer(days, date);
  return { words, days };
}
