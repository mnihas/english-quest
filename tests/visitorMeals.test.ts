import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/systems/gameData';
import { chapterLessons } from '../src/systems/gameKeys';
import { createRng } from '../src/systems/rng';
import { SAVE_KEY, createEmptySave, loadSave, type SaveData } from '../src/systems/save';
import { finishLesson } from '../src/systems/school';
import { MEALS, ensureWish, feedVisitor, isFull, paintFood } from '../src/systems/visitorMeals';
import { MEAL_PLACES, createEmptyMeal } from '../src/systems/visitorMealSave';

const TODAY = '2026-12-28';

function learn(save: SaveData, count: number): SaveData {
  const school = chapterLessons(3)
    .slice(0, count)
    .reduce((done, lesson) => finishLesson(done, lesson.id, false, TODAY), save.school);
  return { ...save, school };
}

describe('głodny Czekuś (W-200, W-201)', () => {
  it('każda gra ma jedzenie z rysunkiem i prośbą', () => {
    expect([...MEAL_PLACES].sort()).toEqual(GAMES.map((game) => game.id).sort());
    for (const place of MEAL_PLACES) {
      const food = MEALS.foods[place];
      expect(food.ask.pl.length * food.ask.en.length * food.name.pl.length * food.name.en.length).toBeGreaterThan(0);
      expect(paintFood(food).data.some((value) => value !== 0)).toBe(true);
    }
  });

  it('nowego gracza prosi o jedzenie z gry, którą otwiera pierwsza lekcja, i trzyma się prośby', () => {
    for (let seed = 1; seed < 20; seed += 1) {
      const { save, wish } = ensureWish(createEmptySave(), 3, TODAY, createRng(seed));
      expect(['mine', 'harbour']).toContain(wish!.place);
      expect(wish!.lock).not.toBeNull();
      // Po lekcji i truskawce prosi dalej o to samo, tylko gra jest już otwarta.
      const fed = feedVisitor(learn(save, 1), 'school', TODAY)!;
      expect(fed).toMatchObject({ wished: false, bites: 1, full: false, coins: 0 });
      const next = ensureWish(fed.save, 3, TODAY, createRng(seed + 50));
      expect(next.wish).toMatchObject({ place: wish!.place, lock: null });
    }
  });

  it('po pierwszym posiłku prosi tylko o otwarte gry, z których dziś nie jadł', () => {
    const save = feedVisitor(learn(createEmptySave(), 1), 'harbour', TODAY)!.save;
    const places = new Set<string>();
    for (let seed = 1; seed < 60; seed += 1) {
      const { wish } = ensureWish(save, 3, TODAY, createRng(seed));
      expect(wish!.lock).toBeNull();
      places.add(wish!.place);
    }
    expect([...places].sort()).toEqual(['arena', 'mine', 'school']);
  });

  it('dwie spełnione prośby napełniają brzuch, monety są raz, a rano znów jest głodny', () => {
    let save = learn(createEmptySave(), 2);
    for (const expected of [2, 4]) {
      const asked = ensureWish(save, 3, TODAY, createRng(expected));
      const meal = feedVisitor(asked.save, asked.wish!.place, TODAY)!;
      expect(meal).toMatchObject({ wished: true, bites: expected, full: expected === 4 });
      save = meal.save;
    }
    expect(save.coins).toBe(MEALS.giftCoins);
    expect(isFull(save, TODAY)).toBe(true);
    expect(ensureWish(save, 3, TODAY, createRng(1)).wish).toBeNull();
    expect(feedVisitor(save, 'arena', TODAY)).toBeNull();
    expect(isFull(save, '2026-12-29')).toBe(false);
    expect(feedVisitor(save, 'arena', '2026-12-29')).toMatchObject({ bites: 1 });
  });

  it('stary albo uszkodzony zapis daje pusty brzuch, a dobry zostaje', () => {
    const load = (meal: unknown): unknown => {
      const save = createEmptySave();
      const raw = JSON.stringify({ ...save, coins: 9, visitor: { ...save.visitor, meal } });
      const loaded = loadSave({ getItem: (key) => (key === SAVE_KEY ? raw : null), setItem: () => undefined });
      expect(loaded.coins).toBe(9);
      return loaded.visitor.meal;
    };
    expect(load(undefined)).toEqual(createEmptyMeal());
    expect(load({ day: 'x', bites: 3 })).toEqual(createEmptyMeal());
    expect(load({ day: TODAY, bites: -1, wish: 'zoo', eaten: ['mine', 'zoo'] })).toEqual({
      day: TODAY,
      bites: 0,
      wish: null,
      eaten: ['mine'],
    });
    const good = { day: TODAY, bites: 2, wish: 'forge', eaten: ['mine'] };
    expect(load(good)).toEqual(good);
  });
});
