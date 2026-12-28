/** Zapis brzucha Czekusia (W-201), osobno, bo czyta go `save.ts`. */
import { isDateKey } from './wordStages';

export const MEAL_PLACES = ['arena', 'school', 'forge', 'bazaar', 'mine', 'harbour'] as const;
export type MealPlace = (typeof MEAL_PLACES)[number];

export interface MealSave {
  /** Dzień, którego dotyczy reszta (data lokalna); null = jeszcze nic nie jadł. */
  readonly day: string | null;
  readonly bites: number;
  /** O co teraz prosi. */
  readonly wish: MealPlace | null;
  /** Skąd już dziś jadł. */
  readonly eaten: readonly MealPlace[];
}

export function createEmptyMeal(): MealSave {
  return { day: null, bites: 0, wish: null, eaten: [] };
}

export function sanitizeMeal(value: unknown): MealSave {
  if (typeof value !== 'object' || value === null) return createEmptyMeal();
  const { day, bites, wish, eaten } = value as Partial<Record<keyof MealSave, unknown>>;
  if (!isDateKey(day)) return createEmptyMeal();
  const places: readonly unknown[] = Array.isArray(eaten) ? eaten : [];
  return {
    day,
    bites: typeof bites === 'number' && Number.isInteger(bites) && bites > 0 ? bites : 0,
    wish: MEAL_PLACES.find((place) => place === wish) ?? null,
    eaten: MEAL_PLACES.filter((place) => places.includes(place)),
  };
}
