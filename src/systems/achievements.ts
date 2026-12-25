/**
 * Osiągnięcia (W-135, W-136): lista z `achievements.json`, postęp liczony z zapisu
 * gry i jednorazowa nagroda w rudzie. Zdobyte osiągnięcie zostaje na zawsze.
 *
 * Prawie wszystko da się policzyć z tego, co gra już zapisuje. Tylko trzy rzeczy
 * (wygrana bez straty serca, wygrana z trzema kutymi kartami, kucie bez ostygnięcia)
 * mają własne znaczniki. Czysty TypeScript bez Phasera.
 */

import rawAchievements from '../data/achievements.json';
import { CHAPTERS } from './chapters';
import type { ForgeSave } from './forgeAlbum';
import { ALL_WORDS, FORGE_DATA, chapterWords } from './gameData';
import type { SaveData } from './save';
import { countWordStages, isDateKey } from './wordStages';

export const ACHIEVEMENT_GROUPS = ['arena', 'mine', 'forge', 'learning'] as const;
export type AchievementGroup = (typeof ACHIEVEMENT_GROUPS)[number];

/** Zdarzenia, których nie widać w reszcie zapisu. */
export const ACHIEVEMENT_FLAGS = ['cleanWin', 'forgedWin', 'allHot'] as const;
export type AchievementFlag = (typeof ACHIEVEMENT_FLAGS)[number];

/** Poziom kopalni, który liczy się do „Odkrywcy”. */
const EXPLORER_LEVEL = 5;
/** Ile różnych srebrnych i złotych kart w talii wymaga „Kuta talia”. */
export const FORGED_DECK_CARDS = 3;

type Counter = (save: SaveData) => number;

/** Ile gracz już ma; cel osiągnięcia jest w danych. */
const COUNTERS = {
  arenaWin: (save) => (save.records.fastestRunMs === null ? 0 : 1),
  streak: (save) => save.records.longestCombo,
  cleanWin: (save) => flagCount(save, 'cleanWin'),
  forgedWin: (save) => flagCount(save, 'forgedWin'),
  mineLevel: (save) => Math.max(0, ...mineLevels(save)),
  mineSets: (save) => mineLevels(save).filter((level) => level >= EXPLORER_LEVEL).length,
  workshop: (save) => sum(Object.values(save.mine.upgrades)),
  // Karty startowe są wykute od początku, więc liczymy tylko to, co wykuł gracz.
  forged: (save) =>
    Math.max(0, sum(Object.values(save.forge.quality)) - FORGE_DATA.startingBronze.length),
  silverCards: (save) => cardsFrom(save.forge, 2),
  goldCards: (save) => cardsFrom(save.forge, 3),
  albumCards: (save) => cardsFrom(save.forge, 1),
  allHot: (save) => flagCount(save, 'allHot'),
  knownWords: (save) => ALL_WORDS.length - countWordStages(save.words, ALL_WORDS).new,
  masteredWords: (save) => countWordStages(save.words, ALL_WORDS).mastered,
  wholeSet: (save) => {
    const best = bestSet(save);
    return best.n >= best.all ? 1 : 0;
  },
  days: (save) => Object.values(save.days).filter((count) => count > 0).length,
} satisfies Record<string, Counter>;

export type AchievementGoal = keyof typeof COUNTERS;

export interface Achievement {
  readonly id: string;
  readonly group: AchievementGroup;
  readonly icon: { readonly sheet: 'town' | 'dungeon'; readonly frame: number };
  readonly goal: AchievementGoal;
  readonly target: number;
  /** Ruda, którą gracz dostaje raz. */
  readonly reward: number;
}

export const ACHIEVEMENTS = parseAchievements(rawAchievements);

/** Część zapisu gry z osiągnięciami. */
export interface AchievementsSave {
  /** Id osiągnięcia → data zdobycia. */
  readonly earned: Readonly<Record<string, string>>;
  readonly flags: Readonly<Partial<Record<AchievementFlag, true>>>;
}

export interface AchievementProgress {
  readonly n: number;
  readonly all: number;
  readonly earned: boolean;
}

export interface AchievementAward {
  readonly save: SaveData;
  /** Osiągnięcia zdobyte teraz, w kolejności z listy. */
  readonly earned: readonly Achievement[];
  readonly ore: number;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function flagCount(save: SaveData, flag: AchievementFlag): number {
  return save.achievements.flags[flag] === true ? 1 : 0;
}

function mineLevels(save: SaveData): number[] {
  return Object.values(save.mine.chapters).map((chapter) => chapter.deepestLevel);
}

function cardsFrom(forge: ForgeSave, quality: number): number {
  return Object.values(forge.quality).filter((value) => value >= quality).length;
}

/** Zestaw słówek najbliższy opanowania w całości. */
function bestSet(save: SaveData): { n: number; all: number } {
  let best = { n: 0, all: 1 };
  for (const chapter of CHAPTERS) {
    const { mastered, total } = countWordStages(save.words, chapterWords(chapter));
    if (total > 0 && mastered / total >= best.n / best.all) best = { n: mastered, all: total };
  }
  return best;
}

/** Sprawdza `achievements.json` przy starcie gry. */
export function parseAchievements(data: { readonly achievements: readonly unknown[] }): Achievement[] {
  const seen = new Set<string>();
  return data.achievements.map((value) => {
    const item = value as Achievement;
    const good =
      typeof item.id === 'string' &&
      !seen.has(item.id) &&
      ACHIEVEMENT_GROUPS.includes(item.group) &&
      Object.hasOwn(COUNTERS, item.goal) &&
      Number.isInteger(item.target) &&
      item.target > 0 &&
      Number.isInteger(item.reward) &&
      item.reward > 0;
    if (!good) throw new Error(`achievements.json: zły wpis ${JSON.stringify(value)}`);
    seen.add(item.id);
    return item;
  });
}

export function createEmptyAchievements(): AchievementsSave {
  return { earned: {}, flags: {} };
}

/** Sprawdza zapis: nieznane osiągnięcia i złe daty są pomijane (W-42). */
export function sanitizeAchievements(value: unknown): AchievementsSave {
  if (typeof value !== 'object' || value === null) return createEmptyAchievements();
  const { earned: dates, flags: marks } = value as Record<string, unknown>;
  const earned: Record<string, string> = {};
  const flags: Partial<Record<AchievementFlag, true>> = {};
  if (typeof dates === 'object' && dates !== null) {
    for (const { id } of ACHIEVEMENTS) {
      const date = (dates as Record<string, unknown>)[id];
      if (isDateKey(date)) earned[id] = date;
    }
  }
  if (typeof marks === 'object' && marks !== null) {
    for (const flag of ACHIEVEMENT_FLAGS) {
      if ((marks as Record<string, unknown>)[flag] === true) flags[flag] = true;
    }
  }
  return { earned, flags };
}

/** Postęp jednego osiągnięcia; raz zdobyte zostaje pełne. */
export function achievementProgress(save: SaveData, item: Achievement): AchievementProgress {
  const set = item.goal === 'wholeSet' ? bestSet(save) : null;
  const all = set?.all ?? item.target;
  if (save.achievements.earned[item.id] !== undefined) return { n: all, all, earned: true };
  const n = Math.min(all, set?.n ?? COUNTERS[item.goal](save));
  return { n, all, earned: n >= all };
}

/** Ile osiągnięć gracz ma, razem z tymi, za które jeszcze nie dostał rudy. */
export function countAchievements(save: SaveData): { n: number; all: number } {
  const n = ACHIEVEMENTS.filter((item) => achievementProgress(save, item).earned).length;
  return { n, all: ACHIEVEMENTS.length };
}

export function withAchievementFlag(save: SaveData, flag: AchievementFlag): SaveData {
  const flags = { ...save.achievements.flags, [flag]: true as const };
  return { ...save, achievements: { ...save.achievements, flags } };
}

/** Zapisuje nowo zdobyte osiągnięcia i dolicza rudę, każdą nagrodę tylko raz. */
export function awardAchievements(save: SaveData, today: string): AchievementAward {
  const earned = ACHIEVEMENTS.filter(
    (item) =>
      save.achievements.earned[item.id] === undefined && achievementProgress(save, item).earned,
  );
  if (earned.length === 0) return { save, earned, ore: 0 };
  const ore = sum(earned.map((item) => item.reward));
  return {
    save: {
      ...save,
      mine: { ...save.mine, ore: save.mine.ore + ore },
      achievements: {
        ...save.achievements,
        earned: {
          ...save.achievements.earned,
          ...Object.fromEntries(earned.map((item) => [item.id, today])),
        },
      },
    },
    earned,
    ore,
  };
}
