/**
 * Cztery stopnie znajomości słówka (W-96): nowe → poznane → utrwalone → opanowane.
 *
 * Wspólne dla areny (walka) i kopalni. Awans zależy od różnych dni (data lokalna
 * urządzenia podawana z zewnątrz), a ostatni stopień także od trafienia słowa
 * w co najmniej dwóch różnych grach. Pomyłka cofa o jeden stopień (nie niżej niż
 * „poznane”), najwyżej raz dziennie; tego dnia słowo już nie awansuje.
 *
 * Czysty TypeScript bez Phasera — da się testować w Vitest.
 */

/** Kolejne stopnie od najsłabszego do najwyższego. */
export const WORD_STAGES = ['new', 'known', 'consolidated', 'mastered'] as const;
export type WordStage = (typeof WORD_STAGES)[number];

/** Gry, w których można trafić słowo (W-96; później dojdą kolejne mini gry). */
export const GAME_IDS = ['arena', 'mine', 'forge', 'harbour', 'bazaar'] as const;
export type GameId = (typeof GAME_IDS)[number];

export interface WordProgress {
  /** Ile poprawnych odpowiedzi z rzędu (0 po pomyłce) — wagi losowania (W-20). */
  readonly streak: number;
  /** Czy ostatnia odpowiedź na to słowo była zła (W-20, KRYTYK W-85). */
  readonly lastWrong: boolean;
  /** Stopień znajomości słówka (W-96). */
  readonly stage: WordStage;
  /** Data `YYYY-MM-DD` ostatniej zmiany stopnia; null = jeszcze nie zmieniano. */
  readonly stageDate: string | null;
  /** Gry, w których słowo było już trafione (bez powtórzeń). */
  readonly games: GameId[];
  /** Data `YYYY-MM-DD` ostatniej pomyłki; chroni awans i cofanie raz dziennie. */
  readonly wrongDate: string | null;
}

/** Postęp wszystkich słówek: id słówka → zapis. */
export type WordProgressMap = Record<string, WordProgress>;

/** Świeży wpis słówka, którego jeszcze nie było w zapisie. */
export function createEmptyWordProgress(): WordProgress {
  return {
    streak: 0,
    lastWrong: false,
    stage: 'new',
    stageDate: null,
    games: [],
    wrongDate: null,
  };
}

export function isWordStage(value: unknown): value is WordStage {
  return typeof value === 'string' && (WORD_STAGES as readonly string[]).includes(value);
}

export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && (GAME_IDS as readonly string[]).includes(value);
}

/** Sprawdza datę w formacie `YYYY-MM-DD` i czy taka data istnieje. */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year === undefined || month === undefined || day === undefined) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Lokalna data urządzenia jako `YYYY-MM-DD` (do podawania funkcjom stopni). */
export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(year)}-${month}-${day}`;
}

function demote(stage: WordStage): WordStage {
  if (stage === 'mastered') return 'consolidated';
  if (stage === 'consolidated') return 'known';
  return stage;
}

/**
 * Zapisuje odpowiedź na słówko: aktualizuje serię (W-20) i stopień (W-96).
 * `date` to data lokalna `YYYY-MM-DD` przekazana z zewnątrz.
 * Zwraca nową mapę, nie zmieniając starej.
 */
export function recordWordAnswer(
  progress: WordProgressMap,
  wordId: string,
  correct: boolean,
  game: GameId,
  date: string,
): WordProgressMap {
  const current = progress[wordId] ?? createEmptyWordProgress();
  const streak = correct ? current.streak + 1 : 0;
  const lastWrong = !correct;

  let stage: WordStage = current.stage;
  let stageDate = current.stageDate;
  let wrongDate = current.wrongDate;
  const gameSet = new Set<GameId>(current.games);
  if (correct) gameSet.add(game);
  const games = GAME_IDS.filter((id) => gameSet.has(id));

  if (correct) {
    // Po pomyłce tego dnia słowo nie awansuje.
    if (wrongDate !== date) {
      if (stage === 'new') {
        stage = 'known';
        stageDate = date;
      } else if (stage === 'known') {
        if (stageDate === null || date > stageDate) {
          stage = 'consolidated';
          stageDate = date;
        }
      } else if (stage === 'consolidated') {
        if ((stageDate === null || date > stageDate) && games.length >= 2) {
          stage = 'mastered';
          stageDate = date;
        }
      }
    }
  } else if (wrongDate !== date) {
    // Pomyłka cofa o jeden stopień, najwyżej raz dziennie.
    const nextStage = demote(stage);
    if (nextStage !== stage) stageDate = date;
    stage = nextStage;
    wrongDate = date;
  }

  return {
    ...progress,
    [wordId]: { streak, lastWrong, stage, stageDate, games, wrongDate },
  };
}

export interface WordStageCounts {
  new: number;
  known: number;
  consolidated: number;
  mastered: number;
  total: number;
}

/** Liczba słówek w każdym stopniu (pasek krainy, W-96). Brak wpisu = nowe. */
export function countWordStages(
  progress: WordProgressMap,
  words: readonly { id: string }[],
): WordStageCounts {
  const counts: WordStageCounts = {
    new: 0,
    known: 0,
    consolidated: 0,
    mastered: 0,
    total: words.length,
  };
  for (const word of words) {
    const stage = progress[word.id]?.stage ?? 'new';
    counts[stage] += 1;
  }
  return counts;
}

/** Ile słówek z podanej listy ma stopień „opanowane” (W-96). */
export function countMasteredWords(
  progress: WordProgressMap,
  words: readonly { id: string }[],
): number {
  let count = 0;
  for (const word of words) {
    if (progress[word.id]?.stage === 'mastered') count += 1;
  }
  return count;
}
