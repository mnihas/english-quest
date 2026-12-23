/**
 * Zapis gry.
 *
 * Cały stan trzymamy w JEDNYM obiekcie `SaveData` z polem `version`.
 * Gra czyta i pisze wyłącznie przez ten moduł, więc później wystarczy
 * podmienić localStorage na serwer bez ruszania scen.
 *
 * Moduł nie używa Phasera. Magazyn można podać z zewnątrz (testy), a gdy
 * localStorage jest niedostępny (prywatna karta, brak zgody), gra działa
 * dalej z domyślnym zapisem w pamięci.
 */

import { createEmptyMineState, isMedal } from './mine';
import type { MineSaveState } from './mine';
import { GAME_IDS, isDateKey, isGameId, isWordStage } from './wordStages';
import type { GameId, WordProgress, WordProgressMap } from './wordStages';

/** Wersja formatu zapisu. Podnosimy ją przy każdej zmianie kształtu SaveData. */
export const SAVE_VERSION = 5;

/** Klucz w localStorage. */
export const SAVE_KEY = 'english-quest/save';

/** Ile ostatnich dni z dobrymi odpowiedziami zostaje w zapisie (W-110). */
export const DAYS_KEEP = 60;

/** Dni z liczbą dobrych odpowiedzi: `YYYY-MM-DD` → liczba (W-110). */
export type DaysMap = Record<string, number>;

export interface RunRecords {
  /** Najdłuższa seria poprawnych odpowiedzi z rzędu. */
  readonly longestCombo: number;
  /** Najszybsza wygrana runa w milisekundach; null = jeszcze żadnej. */
  readonly fastestRunMs: number | null;
}

/** Cały zapis gry. */
export interface SaveData {
  version: number;
  records: RunRecords;
  /** Postęp słówek — rośnie z każdą odpowiedzią i przetrwa zamknięcie gry. */
  words: WordProgressMap;
  /** Czy dziecko widziało już podpowiedzi do kart w pierwszej walce. */
  tutorialSeen: boolean;
  /** Czy dziecko widziało już samouczek kopalni „Jak grać?” (W-106). */
  mineTutorialSeen: boolean;
  /** Trwały postęp kopalni: rekord, przystanki, ruda, medal (W-95). */
  mine: MineSaveState;
  /** Dobre odpowiedzi w ostatnich dniach: data lokalna → liczba (W-110). */
  days: DaysMap;
}

/** Minimum, które musi umieć magazyn (localStorage albo atrapa w testach). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Nowy, pusty zapis. */
export function createEmptySave(): SaveData {
  return {
    version: SAVE_VERSION,
    records: { longestCombo: 0, fastestRunMs: null },
    words: {},
    tutorialSeen: false,
    mineTutorialSeen: false,
    mine: createEmptyMineState(),
    days: {},
  };
}

/** Zostawia najnowsze `keep` dni (W-110). Kolejność wpisów w wyniku jest rosnąca. */
export function trimDays(days: DaysMap, keep = DAYS_KEEP): DaysMap {
  const keys = Object.keys(days)
    .filter(isDateKey)
    .sort();
  const kept = keys.slice(Math.max(0, keys.length - Math.max(0, Math.floor(keep))));
  const result: DaysMap = {};
  for (const key of kept) result[key] = days[key]!;
  return result;
}

/** Sprawdza mapę dni; uszkodzone wpisy (zła data, zła liczba) są pomijane (W-110). */
function sanitizeDays(value: unknown): DaysMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const days: DaysMap = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isDateKey(key)) continue;
    if (typeof entry !== 'number' || !Number.isInteger(entry) || entry < 0) continue;
    days[key] = entry;
  }
  return trimDays(days);
}

/**
 * Zapisuje dobrą odpowiedź w danym dniu: zwiększa licznik i przycina
 * historię do ostatnich 60 dni (W-110). Zwraca nową mapę.
 */
export function addRightAnswer(days: DaysMap, date: string): DaysMap {
  if (!isDateKey(date)) return trimDays(days);
  return trimDays({ ...days, [date]: (days[date] ?? 0) + 1 });
}

/** Domyślny magazyn przeglądarki; null, gdy go nie ma albo jest zablokowany. */
function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Sprawdza pojedynczy wpis postępu słówka; zwraca null, gdy jest zepsuty.
 * `legacy` = stary zapis (wersja 1 albo 2) bez stopni: słowo z serią co najmniej 1
 * zaczyna jako poznane (po starych walkach na arenie), reszta jako nowe (W-96).
 */
function sanitizeWordProgress(value: unknown, legacy: boolean): WordProgress | null {
  if (typeof value !== 'object' || value === null) return null;
  const entry = value as Partial<WordProgress> & Record<string, unknown>;
  const streak = entry.streak;
  const lastWrong = entry.lastWrong;
  if (typeof streak !== 'number' || !Number.isInteger(streak) || streak < 0) return null;
  if (typeof lastWrong !== 'boolean') return null;

  const fallbackStage = streak >= 1 ? 'known' : 'new';
  const stage = legacy
    ? fallbackStage
    : isWordStage(entry.stage)
      ? entry.stage
      : fallbackStage;
  const stageDate = !legacy && isDateKey(entry.stageDate) ? entry.stageDate : null;
  const wrongDate = !legacy && isDateKey(entry.wrongDate) ? entry.wrongDate : null;

  let games: GameId[];
  if (!legacy && Array.isArray(entry.games)) {
    const set = new Set<GameId>();
    for (const item of entry.games) {
      if (isGameId(item)) set.add(item);
    }
    games = GAME_IDS.filter((id) => set.has(id));
  } else if (legacy && streak >= 1) {
    games = ['arena'];
  } else {
    games = [];
  }

  return { streak, lastWrong, stage, stageDate, games, wrongDate };
}

/** Czyści mapę postępu słówek, pomijając uszkodzone wpisy. */
function sanitizeWords(value: unknown, legacy: boolean): WordProgressMap {
  if (typeof value !== 'object' || value === null) return {};
  const words: WordProgressMap = {};
  for (const [id, entry] of Object.entries(value)) {
    const clean = sanitizeWordProgress(entry, legacy);
    if (clean !== null) words[id] = clean;
  }
  return words;
}

/** Sprawdza trwały postęp kopalni; uszkodzone pola dają bezpieczne wartości. */
function sanitizeMine(value: unknown): MineSaveState {
  if (typeof value !== 'object' || value === null) return createEmptyMineState();
  const entry = value as Partial<MineSaveState>;
  const deepestLevel =
    typeof entry.deepestLevel === 'number' &&
    Number.isInteger(entry.deepestLevel) &&
    entry.deepestLevel >= 0
      ? entry.deepestLevel
      : 0;
  const ore =
    typeof entry.ore === 'number' && Number.isInteger(entry.ore) && entry.ore >= 0
      ? entry.ore
      : 0;
  const bestMedal = isMedal(entry.bestMedal) ? entry.bestMedal : 'none';
  const stops = Array.isArray(entry.stops)
    ? [...new Set(
        entry.stops.filter(
          (stop): stop is number =>
            typeof stop === 'number' && Number.isInteger(stop) && stop > 0,
        ),
      )].sort((a, b) => a - b)
    : [];

  return { deepestLevel, stops, ore, bestMedal };
}

/**
 * Wczytuje zapis. Brak wpisu, zły JSON albo inna wersja formatu dają
 * czysty zapis zamiast wywalać grę.
 */
export function loadSave(storage: StorageLike | null = defaultStorage()): SaveData {
  if (storage === null) return createEmptySave();

  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return createEmptySave();
  }
  if (raw === null) return createEmptySave();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return createEmptySave();
  }
  if (typeof parsed !== 'object' || parsed === null) return createEmptySave();

  const value = parsed as Partial<SaveData>;
  // Wersje 1 i 2 czytamy dalej i migrujemy: stopnie słówek (W-96) i postęp kopalni (W-95).
  if (
    value.version !== 1 &&
    value.version !== 2 &&
    value.version !== 3 &&
    value.version !== 4 &&
    value.version !== SAVE_VERSION
  ) {
    return createEmptySave();
  }
  const legacy = value.version < 3;

  const records = value.records as Partial<RunRecords> | undefined;
  const longestCombo =
    records !== undefined &&
    typeof records.longestCombo === 'number' &&
    Number.isInteger(records.longestCombo) &&
    records.longestCombo >= 0
      ? records.longestCombo
      : 0;
  const fastestRunMs =
    records !== undefined &&
    typeof records.fastestRunMs === 'number' &&
    Number.isFinite(records.fastestRunMs) &&
    records.fastestRunMs >= 0
      ? records.fastestRunMs
      : null;

  return {
    version: SAVE_VERSION,
    records: { longestCombo, fastestRunMs },
    words: sanitizeWords(value.words, legacy),
    tutorialSeen: value.tutorialSeen === true,
    mineTutorialSeen: value.mineTutorialSeen === true,
    mine: legacy ? createEmptyMineState() : sanitizeMine(value.mine),
    days: sanitizeDays(value.days),
  };
}

/** Zapisuje stan gry. Błąd magazynu (np. pełna pamięć) nie psuje gry. */
export function writeSave(data: SaveData, storage: StorageLike | null = defaultStorage()): void {
  if (storage === null) return;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Brak miejsca albo zablokowany zapis — zostajemy z grą w pamięci.
  }
}

export interface RecordUpdateInput {
  /** Najdłuższe combo zakończonej runy. */
  combo: number;
  /** Czas wygranej runy w ms; null/pominięte przy przegranej. */
  runMs?: number | null;
}

export interface RecordUpdate {
  records: RunRecords;
  /** Czy padł rekord najdłuższego combo. */
  newCombo: boolean;
  /** Czy padł rekord najszybszej wygranej runy. */
  newFastest: boolean;
}

/** Porównuje wynik runy z rekordami i zwraca nowe rekordy oraz informację, co padło. */
export function updateRecords(records: RunRecords, input: RecordUpdateInput): RecordUpdate {
  const combo = Math.max(0, Math.floor(input.combo));
  const newCombo = combo > records.longestCombo;
  const longestCombo = newCombo ? combo : records.longestCombo;

  let fastestRunMs = records.fastestRunMs;
  let newFastest = false;
  const runMs = input.runMs;
  if (runMs !== undefined && runMs !== null && Number.isFinite(runMs) && runMs >= 0) {
    if (fastestRunMs === null || runMs < fastestRunMs) {
      fastestRunMs = Math.round(runMs);
      newFastest = true;
    }
  }

  return { records: { longestCombo, fastestRunMs }, newCombo, newFastest };
}
