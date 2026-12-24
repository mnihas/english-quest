import { describe, expect, it } from 'vitest';
import { HARBOUR_DATA } from '../src/systems/gameData';
import {
  addCatch,
  albumFish,
  basketCount,
  basketFish,
  buyHarbourUpgrade,
  canCook,
  cookMeal,
  createEmptyHarbourSave,
  eatMeal,
  fishAlbumProgress,
  harbourUpgradeValue,
  sanitizeHarbourSave,
  sellBasket,
} from '../src/systems/harbourSave';
import { createEmptySave, loadSave, writeSave, SAVE_KEY } from '../src/systems/save';

const catchAll = (ids: string[]) =>
  ids.reduce((save, id) => addCatch(save, id, 50).save, createEmptyHarbourSave());

describe('album i kosz (W-139)', () => {
  it('nowy gatunek, rekord i zwykła ryba', () => {
    const first = addCatch(createEmptyHarbourSave(), 'carp', 40);
    expect(first.news).toBe('species');
    const second = addCatch(first.save, 'carp', 60);
    expect(second.news).toBe('record');
    const third = addCatch(second.save, 'carp', 50);
    expect(third.news).toBeNull();
    expect(third.save.album.carp).toBe(60);
    expect(third.save.basket.carp).toBe(3);
    expect(fishAlbumProgress(third.save, HARBOUR_DATA)).toEqual({ n: 1, all: 18 });
    expect(albumFish(HARBOUR_DATA)).toHaveLength(18);
  });

  it('sprzedaż opróżnia kosz, album zostaje', () => {
    const sold = sellBasket(catchAll(['shark', 'carp', 'carp']), HARBOUR_DATA);
    expect(sold.coins).toBe(55);
    expect(basketCount(sold.save)).toBe(0);
    expect(sold.save.album.shark).toBe(50);
  });

  it('zupa bierze 3 najtańsze ryby i jest jedna w zapasie', () => {
    const save = catchAll(['shark', 'sardine', 'carp', 'tuna', 'carp', 'sardine', 'eel']);
    const cooked = cookMeal(save, HARBOUR_DATA, 'soup');
    expect(basketFish(cooked, HARBOUR_DATA).map(({ fish, count }) => [fish.id, count])).toEqual([
      ['carp', 1],
      ['tuna', 1],
      ['eel', 1],
      ['shark', 1],
    ]);
    expect(canCook(cooked, HARBOUR_DATA, 'soup')).toBe(false);
    expect(canCook(cooked, HARBOUR_DATA, 'sandwich')).toBe(true);
    const eaten = eatMeal(cooked, 'soup');
    expect(eaten.eaten).toBe(true);
    expect(eatMeal(eaten.save, 'soup').eaten).toBe(false);
    expect(cookMeal(catchAll(['carp']), HARBOUR_DATA, 'sandwich').meals.sandwich).toBe(false);
  });
});

describe('szopa rybacka (W-140)', () => {
  it('kupuje poziomy za monety, a ostatni wymaga słówek', () => {
    const empty = createEmptyHarbourSave();
    expect(buyHarbourUpgrade(empty, HARBOUR_DATA, 'bait', 119, 0).purchased).toBe(false);
    const bought = buyHarbourUpgrade(empty, HARBOUR_DATA, 'bait', 130, 0);
    expect(bought.coins).toBe(10);
    expect(harbourUpgradeValue(HARBOUR_DATA, 'bait', bought.save.upgrades.bait)).toBe(10);
    expect(buyHarbourUpgrade(bought.save, HARBOUR_DATA, 'bait', 999, 9).purchased).toBe(false);
    const top = buyHarbourUpgrade(bought.save, HARBOUR_DATA, 'bait', 999, 10);
    expect(harbourUpgradeValue(HARBOUR_DATA, 'bait', top.save.upgrades.bait)).toBe(12);
  });
});

describe('zapis przystani (W-139)', () => {
  it('stary zapis bez przystani dostaje pustą, a złe wartości znikają', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    const { harbour: _harbour, coins: _coins, ...old } = createEmptySave();
    store.set(SAVE_KEY, JSON.stringify(old));
    const loaded = loadSave(storage);
    expect(loaded.harbour).toEqual(createEmptyHarbourSave());
    expect(loaded.coins).toBe(0);

    const saved = { ...loaded, coins: 42, harbour: catchAll(['carp', 'eel']) };
    writeSave(saved, storage);
    expect(loadSave(storage)).toEqual(saved);

    expect(
      sanitizeHarbourSave(
        { album: { carp: 40, dragon: 9 }, basket: { eel: -2 }, upgrades: { rod: 9 }, meals: 1 },
        HARBOUR_DATA,
      ),
    ).toEqual({
      album: { carp: 40 },
      basket: {},
      upgrades: { rod: 3, reel: 0, bait: 0 },
      meals: { soup: false, sandwich: false },
    });
  });
});
