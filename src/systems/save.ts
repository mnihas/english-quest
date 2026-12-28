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

import { createEmptyAchievements, sanitizeAchievements } from './achievements';
import type { AchievementsSave } from './achievements';
import { createEmptyBazaarSave, sanitizeBazaarSave } from './bazaarSave';
import type { BazaarSave } from './bazaarSave';
import { CHAPTERS, DEFAULT_CHAPTER } from './chapters';
import { sanitizeKeyBonuses } from './gameKeys';
import { createEmptyMineSave, isMedal } from './mine';
import type { MineChapterState, MineSave } from './mine';
import { createEmptyForgeSave, oldRackRefund, sanitizeForgeSave } from './forgeAlbum';
import type { ForgeSave } from './forgeAlbum';
import { BAZAAR_DATA, FORGE_DATA, HARBOUR_DATA, MINE_DATA } from './gameData';
import { createEmptyHarbourSave, sanitizeHarbourSave } from './harbourSave';
import type { HarbourSave } from './harbourSave';
import { createEmptyLegendsSave, sanitizeLegendsSave } from './legends';
import type { LegendsSave } from './legends';
import { createEmptySchoolSave, sanitizeSchoolSave } from './school';
import type { SchoolSave } from './school';
import { trimDays } from './stats';
import type { DaysMap } from './stats';
import { safeCount } from './upgrades';
import { createEmptyVisitorSave, sanitizeVisitorSave } from './visitor';
import type { VisitorSave } from './visitor';
import { sanitizeUpgrades } from './workshop';
import { GAME_IDS, isDateKey, isGameId, isWordStage } from './wordStages';
import type { GameId, WordProgress, WordProgressMap } from './wordStages';

/**
 * Wersja formatu zapisu. Podnosimy ją, gdy stary zapis trzeba przerobić. Nowe pole,
 * którego brak daje bezpieczną wartość (np. `school` albo `forge`), jej nie zmienia.
 */
export const SAVE_VERSION = 7;

/** Klucz w localStorage. */
export const SAVE_KEY = 'english-quest/save';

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
  /** Czy gracz widział już wprowadzenie z Czekusiem (W-199). */
  introSeen: boolean;
  /** Czy dziecko widziało już podpowiedzi do kart w pierwszej walce. */
  tutorialSeen: boolean;
  /** Czy dziecko widziało już samouczek kopalni „Jak grać?” (W-106). */
  mineTutorialSeen: boolean;
  /** Gwiazdki lekcji i pomyłki do powtórki w Szkole (W-155–W-157). */
  school: SchoolSave;
  /** Czekające premie za pierwszą grę po otwarciu, np. „3:mine” (W-185). */
  keyBonuses: string[];
  /** Trwały postęp kopalni: ruda, warsztat i osobno każdy rozdział (W-95, W-118). */
  mine: MineSave;
  /** Album kart, rozbudowa i powtórki kuźni (W-131). */
  forge: ForgeSave;
  /** Czy gracz widział już samouczek kuźni (W-132). */
  forgeTutorialSeen: boolean;
  /** Album ryb, kosz, szopa i posiłki przystani (W-139–W-141). */
  harbour: HarbourSave;
  /** Czy gracz widział już samouczek przystani. */
  harbourTutorialSeen: boolean;
  /** Gwiazdki, stali klienci i rozbudowa bazaru (W-147–W-149). */
  bazaar: BazaarSave;
  /** Czy gracz widział już samouczek bazaru. */
  bazaarTutorialSeen: boolean;
  /** Monety wspólne dla całej wioski. */
  coins: number;
  /** Dobre odpowiedzi w ostatnich dniach: data lokalna → liczba (W-110). */
  days: DaysMap;
  /** Zdobyte osiągnięcia i znaczniki do nich (W-135). */
  achievements: AchievementsSave;
  /** Ostatni prezent od Czekusia (W-167). */
  visitor: VisitorSave;
  /** Wielkie ryby, które już biorą, i zakończone zestawy (W-194). */
  legends: LegendsSave;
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
    introSeen: false,
    tutorialSeen: false,
    mineTutorialSeen: false,
    school: createEmptySchoolSave(),
    keyBonuses: [],
    mine: createEmptyMineSave(),
    forge: createEmptyForgeSave(FORGE_DATA),
    forgeTutorialSeen: false,
    harbour: createEmptyHarbourSave(),
    harbourTutorialSeen: false,
    bazaar: createEmptyBazaarSave(),
    bazaarTutorialSeen: false,
    coins: 0,
    days: {},
    achievements: createEmptyAchievements(),
    visitor: createEmptyVisitorSave(),
    legends: createEmptyLegendsSave(),
  };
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

/** Sprawdza postęp kopalni w jednym rozdziale; uszkodzone pola dają bezpieczne wartości. */
function sanitizeMineChapter(value: unknown): MineChapterState | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const entry = value as Partial<MineChapterState>;
  const deepestLevel =
    typeof entry.deepestLevel === 'number' &&
    Number.isInteger(entry.deepestLevel) &&
    entry.deepestLevel >= 0
      ? entry.deepestLevel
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
  return { deepestLevel, stops, bestMedal };
}

/**
 * Sprawdza trwały postęp kopalni. `flat` = zapis sprzed wersji 7, gdzie rekord,
 * przystanki i medal były jedne: przechodzą do rozdziału 3 (W-118).
 */
function sanitizeMine(value: unknown, flat: boolean): MineSave {
  if (typeof value !== 'object' || value === null) return createEmptyMineSave();
  const entry = value as Partial<MineSave>;
  const ore =
    typeof entry.ore === 'number' && Number.isInteger(entry.ore) && entry.ore >= 0
      ? entry.ore
      : 0;
  const stored: Record<string, unknown> = flat
    ? { [String(DEFAULT_CHAPTER)]: value }
    : typeof entry.chapters === 'object' && entry.chapters !== null
      ? entry.chapters
      : {};
  const chapters: Record<string, MineChapterState> = {};
  for (const chapter of CHAPTERS) {
    const clean = sanitizeMineChapter(stored[String(chapter)]);
    if (clean !== null) chapters[String(chapter)] = clean;
  }
  return { ore, upgrades: sanitizeUpgrades(entry.upgrades, MINE_DATA.workshop), chapters };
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
    value.version !== 5 &&
    value.version !== 6 &&
    value.version !== 7 &&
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

  const mine = legacy ? createEmptyMineSave() : sanitizeMine(value.mine, value.version < 7);

  const words = sanitizeWords(value.words, legacy);

  return {
    version: SAVE_VERSION,
    records: { longestCombo, fastestRunMs },
    words,
    // Kto grał przed wprowadzeniem, zna już mapę.
    introSeen:
      typeof value.introSeen === 'boolean'
        ? value.introSeen
        : value.tutorialSeen === true || Object.keys(words).length > 0,
    tutorialSeen: value.tutorialSeen === true,
    mineTutorialSeen: value.mineTutorialSeen === true,
    school: sanitizeSchoolSave(value.school),
    keyBonuses: sanitizeKeyBonuses(value.keyBonuses),
    // Pierwszy zapis po zmianie nie ma już stojaka, więc zwrot rudy jest raz (W-160).
    mine: { ...mine, ore: mine.ore + oldRackRefund(value.forge) },
    // Starsze zapisy nie mają kuźni: dostają 4 brązowe karty.
    forge: sanitizeForgeSave(value.forge, FORGE_DATA),
    forgeTutorialSeen: value.forgeTutorialSeen === true,
    harbour: sanitizeHarbourSave(value.harbour, HARBOUR_DATA),
    harbourTutorialSeen: value.harbourTutorialSeen === true,
    bazaar: sanitizeBazaarSave(value.bazaar, BAZAAR_DATA),
    bazaarTutorialSeen: value.bazaarTutorialSeen === true,
    coins: safeCount(value.coins),
    days: sanitizeDays(value.days),
    achievements: sanitizeAchievements(value.achievements),
    visitor: sanitizeVisitorSave(value.visitor),
    legends: sanitizeLegendsSave(value.legends),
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

/**
 * „Zacznij od nowa” (W-112): zastępuje cały zapis czystym, jak przy pierwszym
 * uruchomieniu. Ustawienia (`settings.ts`, osobny klucz) zostają bez zmian.
 */
export function resetProgress(storage: StorageLike | null = defaultStorage()): SaveData {
  const fresh = createEmptySave();
  writeSave(fresh, storage);
  return fresh;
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
