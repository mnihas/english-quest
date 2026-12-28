/**
 * Głodny Czekuś (W-200, W-201): na mapie prosi o jedzenie z jednej z gier, a każda udana
 * gra go karmi. Pełny brzuch wystarcza do końca dnia. Czysty TypeScript bez Phasera.
 */
import rawMeals from '../data/meals.json';
import { paintGood } from './bazaarArt';
import { chapterLessons, gameLock, type GameLock } from './gameKeys';
import { GAMES } from './gameData';
import type { PixelBuffer } from './pixelBuffer';
import type { Rng } from './rng';
import type { SaveData } from './save';
import { MAX_STARS, lessonStars } from './school';
import type { GameEntry } from './types';
import { MEAL_PLACES, type MealPlace, type MealSave } from './visitorMealSave';
import { paintSouvenir } from './visitorTrophyArt';

interface LangText {
  readonly pl: string;
  readonly en: string;
}

export interface Food {
  readonly art: string;
  readonly name: LangText;
  readonly ask: LangText;
}

interface MealsData {
  readonly version: number;
  /** Tyle kęsów mieści brzuch. */
  readonly full: number;
  /** Kęsy za jedzenie, o które prosił, i za każde inne. */
  readonly wishBites: number;
  readonly otherBites: number;
  /** Monety za najedzonego Czekusia, raz dziennie. */
  readonly giftCoins: number;
  readonly foods: Readonly<Record<MealPlace, Food>>;
}

export const MEALS: MealsData = rawMeals;

export function paintFood(food: Food): PixelBuffer {
  return food.art === 'popcorn' ? paintSouvenir('arena') : paintGood(food.art, null);
}

/** Brzuch z dziś; nowy dzień zaczyna się od pustego. */
export function mealToday(meal: MealSave, today: string): MealSave {
  return meal.day === today ? meal : { day: today, bites: 0, wish: null, eaten: [] };
}

export function isFull(save: SaveData, today: string): boolean {
  return mealToday(save.visitor.meal, today).bites >= MEALS.full;
}

export interface Wish {
  readonly place: MealPlace;
  readonly game: GameEntry;
  /** Najpierw trzeba się czegoś nauczyć: ta sama kłódka co na polu gry. */
  readonly lock: GameLock | null;
}

/**
 * O co Czekuś teraz prosi. Prośba zostaje do zjedzenia, więc po lekcji, która otworzyła
 * grę, dalej prosi o tę samą grę. Najedzony o nic nie prosi.
 */
export function ensureWish(
  save: SaveData,
  chapter: number,
  today: string,
  rng: Rng,
): { save: SaveData; wish: Wish | null } {
  const meal = mealToday(save.visitor.meal, today);
  if (meal.bites >= MEALS.full) return { save, wish: null };
  const place = meal.wish ?? pickWish(save, meal, chapter, rng);
  const game = GAMES.find((entry) => entry.id === place)!;
  const wish = { place, game, lock: gameLock(game, save.school, chapter) };
  if (meal.wish === place) return { save, wish };
  return { save: withMeal(save, { ...meal, wish: place }), wish };
}

function pickWish(save: SaveData, meal: MealSave, chapter: number, rng: Rng): MealPlace {
  const locked = GAMES.filter((game) => gameLock(game, save.school, chapter) !== null);
  const easy = locked.filter((game) => game.lock === 'first');
  // Bez żadnej lekcji zawsze najpierw nauka; potem zamknięta gra tylko na pierwszy posiłek dnia.
  if (easy.length > 0) return rng.pick(easy).id as MealPlace;
  if (locked.length > 0 && meal.eaten.length === 0) return rng.pick(locked).id as MealPlace;
  const toLearn = chapterLessons(chapter).some(
    (lesson) => lessonStars(save.school, lesson.id) < MAX_STARS,
  );
  const open = MEAL_PLACES.filter(
    (place) => !locked.some((game) => game.id === place) && (place !== 'school' || toLearn),
  );
  const fresh = open.filter((place) => !meal.eaten.includes(place));
  return rng.pick(fresh.length > 0 ? fresh : open);
}

export interface Meal {
  readonly save: SaveData;
  readonly place: MealPlace;
  /** Dokładnie to, o co prosił. */
  readonly wished: boolean;
  readonly bites: number;
  /** Właśnie się najadł. */
  readonly full: boolean;
  readonly coins: number;
}

/** Udana gra karmi Czekusia; najedzony już nic nie je (null). */
export function feedVisitor(save: SaveData, place: MealPlace, today: string): Meal | null {
  const meal = mealToday(save.visitor.meal, today);
  if (meal.bites >= MEALS.full) return null;
  const wished = meal.wish === place;
  const bites = Math.min(MEALS.full, meal.bites + (wished ? MEALS.wishBites : MEALS.otherBites));
  const full = bites >= MEALS.full;
  const coins = full ? MEALS.giftCoins : 0;
  const eaten = meal.eaten.includes(place) ? meal.eaten : [...meal.eaten, place];
  const fed = withMeal(save, { ...meal, bites, eaten, wish: wished || full ? null : meal.wish });
  return { save: { ...fed, coins: save.coins + coins }, place, wished, bites, full, coins };
}

function withMeal(save: SaveData, meal: MealSave): SaveData {
  return { ...save, visitor: { ...save.visitor, meal } };
}
