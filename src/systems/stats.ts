/**
 * Statystyki dla ekranu „Postępy” (W-110): dni z dobrymi odpowiedziami,
 * tydzień od poniedziałku do niedzieli i podpowiedź, czego brakuje słówku
 * do następnego stopnia (zasady W-96).
 *
 * Czysty TypeScript bez Phasera. Dzień i „dziś” są podawane z zewnątrz
 * jako lokalna data `YYYY-MM-DD`, więc da się to testować w Vitest.
 */

import type { WordProgress } from './wordStages';
import { isDateKey, localDateKey } from './wordStages';

/** Ile ostatnich dni z dobrymi odpowiedziami zostaje w zapisie (W-110). */
export const DAYS_KEEP = 60;

/** Dni z liczbą dobrych odpowiedzi: `YYYY-MM-DD` → liczba (W-110). */
export type DaysMap = Record<string, number>;

/** Zostawia najnowsze `keep` dni. Kolejność wpisów w wyniku jest rosnąca. */
export function trimDays(days: DaysMap, keep = DAYS_KEEP): DaysMap {
  const keys = Object.keys(days)
    .filter(isDateKey)
    .sort();
  const kept = keys.slice(Math.max(0, keys.length - Math.max(0, Math.floor(keep))));
  const result: DaysMap = {};
  for (const key of kept) result[key] = days[key]!;
  return result;
}

/**
 * Zapisuje dobrą odpowiedź w danym dniu: zwiększa licznik i przycina
 * historię do ostatnich 60 dni (W-110). Zwraca nową mapę.
 */
export function addRightAnswer(days: DaysMap, date: string): DaysMap {
  if (!isDateKey(date)) return trimDays(days);
  return trimDays({ ...days, [date]: (days[date] ?? 0) + 1 });
}

/** Klucze podpowiedzi, czego brakuje słówku do następnego stopnia (W-96, W-110). */
export type WordHintKey =
  | 'stats.hint.mastered'
  | 'stats.hint.missedToday'
  | 'stats.hint.new'
  | 'stats.hint.consolidatedMineToday'
  | 'stats.hint.consolidatedMine'
  | 'stats.hint.consolidatedArenaToday'
  | 'stats.hint.consolidatedArena'
  | 'stats.hint.advancedToday'
  | 'stats.hint.remaining';

/** „Dziś” to data lokalna; data zmiany stopnia z przyszłości liczy się jak dzisiejsza. */
function isTodayOrFuture(date: string | null, today: string): boolean {
  return date !== null && date >= today;
}

/**
 * Wybiera pierwsze pasujące zdanie z tabeli podpowiedzi w docs/UI.md 5.4.
 * Brak wpisu słówka traktuje jak stopień „nowe”.
 */
export function wordHintKey(progress: WordProgress | undefined, today: string): WordHintKey {
  const entry: WordProgress = progress ?? {
    streak: 0,
    lastWrong: false,
    stage: 'new',
    stageDate: null,
    games: [],
    wrongDate: null,
  };

  if (entry.stage === 'mastered') return 'stats.hint.mastered';
  if (entry.wrongDate === today) return 'stats.hint.missedToday';
  if (entry.stage === 'new') return 'stats.hint.new';

  const movedToday = isTodayOrFuture(entry.stageDate, today);
  const inMine = entry.games.includes('mine');
  const inArena = entry.games.includes('arena');

  if (entry.stage === 'consolidated') {
    if (inMine && !inArena) {
      return movedToday ? 'stats.hint.consolidatedMineToday' : 'stats.hint.consolidatedMine';
    }
    if (inArena && !inMine) {
      return movedToday ? 'stats.hint.consolidatedArenaToday' : 'stats.hint.consolidatedArena';
    }
  }

  if (movedToday && (entry.stage === 'known' || entry.stage === 'consolidated')) {
    return 'stats.hint.advancedToday';
  }

  return 'stats.hint.remaining';
}

/** Jeden dzień tygodnia na ekranie „Postępy”: numer 0 = poniedziałek … 6 = niedziela. */
export interface WeekDay {
  /** Data `YYYY-MM-DD`. */
  readonly date: string;
  /** 0 = poniedziałek, 6 = niedziela. */
  readonly weekday: number;
  readonly count: number;
}

export interface WeekView {
  /** Siedem dni od poniedziałku do niedzieli tygodnia, w którym jest `today`. */
  readonly days: WeekDay[];
  /** Suma dobrych odpowiedzi w tym tygodniu. */
  readonly total: number;
}

function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year!, month! - 1, day!);
}

/**
 * Tydzień od poniedziałku do niedzieli zawierający `today` (data lokalna).
 * Liczy się z mapy dni; brak dnia to 0. Działa na przełomie miesiąca i roku.
 */
export function weekView(days: DaysMap, today: string): WeekView {
  const date = parseDateKey(isDateKey(today) ? today : localDateKey(new Date()));
  const weekday = (date.getDay() + 6) % 7;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - weekday);

  const weekDays: WeekDay[] = [];
  let total = 0;
  for (let index = 0; index < 7; index += 1) {
    const current = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const key = localDateKey(current);
    const count = days[key] ?? 0;
    weekDays.push({ date: key, weekday: index, count });
    total += count;
  }
  return { days: weekDays, total };
}
