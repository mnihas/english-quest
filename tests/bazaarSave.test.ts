import { describe, expect, it } from 'vitest';
import {
  addVisit,
  bazaarFishValue,
  bazaarMedal,
  bazaarUpgradeValue,
  buyBazaarUpgrade,
  createEmptyBazaarSave,
  finishDay,
  heartsOf,
  regularsProgress,
  sanitizeBazaarSave,
  visitsToNextHeart,
  type BazaarSave,
} from '../src/systems/bazaarSave';
import { BAZAAR_DATA, HARBOUR_DATA } from '../src/systems/gameData';
import { addCatch, createEmptyHarbourSave } from '../src/systems/harbourSave';
import { createEmptySave, loadSave, SAVE_KEY, writeSave, type StorageLike } from '../src/systems/save';

function memory(initial?: object): StorageLike {
  let stored = initial === undefined ? null : JSON.stringify(initial);
  return {
    getItem: (key) => (key === SAVE_KEY ? stored : null),
    setItem: (_, value) => {
      stored = value;
    },
  };
}

function withRegulars(count: number): BazaarSave {
  const visits = Object.fromEntries(BAZAAR_DATA.regulars.slice(0, count).map(({ id }) => [id, 6]));
  return { ...createEmptyBazaarSave(), visits };
}

describe('stali klienci i gwiazdki (W-147)', () => {
  it('serca po 1, 3 i 6 dobrych obsługach, prezent tylko raz', () => {
    let save = createEmptyBazaarSave();
    const hearts: number[] = [];
    const gifts: boolean[] = [];
    for (let visit = 0; visit < 8; visit += 1) {
      const added = addVisit(save, BAZAAR_DATA, 'tom');
      save = added.save;
      hearts.push(heartsOf(save, BAZAAR_DATA, 'tom'));
      gifts.push(added.gift);
    }
    expect(hearts).toEqual([1, 1, 2, 2, 2, 3, 3, 3]);
    expect(gifts.filter(Boolean)).toHaveLength(1);
    expect(gifts[5]).toBe(true);
    expect(visitsToNextHeart(createEmptyBazaarSave(), BAZAAR_DATA, 'tom')).toBe(1);
    expect(regularsProgress(save, BAZAAR_DATA)).toEqual({ n: 1, all: 12 });
  });

  it('medal za 3, 6 i 12 stałych klientów, złoty także za słówka', () => {
    const medal = (count: number, words = 0) => bazaarMedal(withRegulars(count), BAZAAR_DATA, words);
    expect([medal(2), medal(3), medal(6), medal(12), medal(12, 20)]).toEqual([
      'none',
      'bronze',
      'silver',
      'silver',
      'gold',
    ]);
  });

  it('nowa gwiazdka po 6 dobrych obsługach, najwyżej pięć', () => {
    const save = createEmptyBazaarSave();
    expect(finishDay(save, BAZAAR_DATA, { clean: 5, bestStreak: 3 })).toMatchObject({
      newStar: false,
      newRecord: true,
    });
    expect(finishDay(save, BAZAAR_DATA, { clean: 6, bestStreak: 0 }).save.stars).toBe(2);
    expect(finishDay({ ...save, stars: 5 }, BAZAAR_DATA, { clean: 8, bestStreak: 8 }).save.stars).toBe(5);
  });
});

describe('rozbudowa i ryby (W-148)', () => {
  it('zakup zabiera monety, a najwyższy poziom wymaga słówek', () => {
    const save = createEmptyBazaarSave();
    expect(buyBazaarUpgrade(save, BAZAAR_DATA, 'awning', 59, 0).purchased).toBe(false);
    const bought = buyBazaarUpgrade(save, BAZAAR_DATA, 'awning', 70, 0);
    expect(bought).toMatchObject({ purchased: true, coins: 10 });
    expect(bazaarUpgradeValue(BAZAAR_DATA, 'awning', bought.save.upgrades.awning)).toBe(20);
    const top = { ...save, upgrades: { awning: 0, tea: 1, sign: 0 } };
    expect(buyBazaarUpgrade(top, BAZAAR_DATA, 'tea', 900, 9).purchased).toBe(false);
    expect(buyBazaarUpgrade(top, BAZAAR_DATA, 'tea', 900, 10).purchased).toBe(true);
  });

  it('ryby z kosza są na bazarze o ćwierć droższe', () => {
    const fish = HARBOUR_DATA.fish.find(({ coins }) => coins >= 8)!;
    const { save } = addCatch(createEmptyHarbourSave(), fish.id, 20);
    expect(bazaarFishValue(save, HARBOUR_DATA, BAZAAR_DATA)).toBe(Math.floor(fish.coins * 1.25));
  });
});

describe('zapis bazaru (W-42)', () => {
  it('stary zapis bez bazaru zachowuje postęp i zaczyna od jednej gwiazdki', () => {
    const { bazaar: _bazaar, bazaarTutorialSeen: _seen, ...old } = { ...createEmptySave(), coins: 77 };
    const loaded = loadSave(memory(old));
    expect(loaded.coins).toBe(77);
    expect(loaded.bazaar).toEqual(createEmptyBazaarSave());
    expect(loaded.bazaarTutorialSeen).toBe(false);
  });

  it('zapisuje i odczytuje postęp', () => {
    const storage = memory();
    const save = { ...createEmptySave(), bazaar: { ...withRegulars(2), stars: 3 }, bazaarTutorialSeen: true };
    writeSave(save, storage);
    expect(loadSave(storage)).toEqual(save);
  });

  it('uszkodzone wartości są pomijane', () => {
    expect(
      sanitizeBazaarSave(
        { stars: 99, visits: { tom: 500, smok: 3, ben: -1 }, bestStreak: 'x', upgrades: { tea: 9 } },
        BAZAAR_DATA,
      ),
    ).toEqual({ stars: 5, visits: { tom: 6 }, bestStreak: 0, upgrades: { awning: 0, tea: 2, sign: 0 } });
    expect(sanitizeBazaarSave([], BAZAAR_DATA)).toEqual(createEmptyBazaarSave());
  });
});
