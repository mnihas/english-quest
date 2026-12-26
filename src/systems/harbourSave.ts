/**
 * Postęp przystani: album ryb, kosz, szopa i posiłki (W-139–W-141). Monety są wspólne
 * dla całej wioski i leżą obok, w `SaveData.coins`.
 */

import {
  HARBOUR_ZONES,
  type FishSpecies,
  type HarbourData,
  type HarbourMeal,
  type HarbourUpgradeId,
} from './harbourData';
import { clampUpgradeLevel, levelOffer, safeCount, type LevelOffer } from './upgrades';

export interface HarbourSave {
  /** Id gatunku → największa złowiona ryba w centymetrach. */
  album: Record<string, number>;
  /** Id gatunku → liczba ryb w koszu. */
  basket: Record<string, number>;
  upgrades: Record<HarbourUpgradeId, number>;
  /** Posiłek gotowy na następną grę, najwyżej po jednym. */
  meals: Record<HarbourMeal, boolean>;
}

export function createEmptyHarbourSave(): HarbourSave {
  return {
    album: {},
    basket: {},
    upgrades: { rod: 0, reel: 0, bait: 0 },
    meals: { soup: false, sandwich: false },
  };
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Sprawdza zapis: nieznane gatunki i złe wartości są pomijane (W-42). */
export function sanitizeHarbourSave(value: unknown, config: HarbourData): HarbourSave {
  const entry = record(value);
  const counts = (stored: Record<string, unknown>): Record<string, number> => {
    const clean: Record<string, number> = {};
    for (const { id } of config.fish) {
      const count = safeCount(stored[id]);
      if (count > 0) clean[id] = count;
    }
    return clean;
  };
  const upgrades = record(entry.upgrades);
  const meals = record(entry.meals);
  const level = (id: HarbourUpgradeId): number =>
    clampUpgradeLevel(upgrades[id], config.upgrades[id].prices.length);
  return {
    album: counts(record(entry.album)),
    basket: counts(record(entry.basket)),
    upgrades: { rod: level('rod'), reel: level('reel'), bait: level('bait') },
    meals: { soup: meals.soup === true, sandwich: meals.sandwich === true },
  };
}

/** Co nowego w albumie po złowieniu ryby. */
export type CatchNews = 'species' | 'record' | null;

/** Wkłada rybę do kosza i poprawia rekord w albumie. */
export function addCatch(
  save: HarbourSave,
  fishId: string,
  cm: number,
): { save: HarbourSave; news: CatchNews } {
  const best = save.album[fishId];
  const news: CatchNews = best === undefined ? 'species' : cm > best ? 'record' : null;
  return {
    news,
    save: {
      ...save,
      album: { ...save.album, [fishId]: Math.max(best ?? 0, cm) },
      basket: { ...save.basket, [fishId]: (save.basket[fishId] ?? 0) + 1 },
    },
  };
}

export function basketCount(save: HarbourSave): number {
  return Object.values(save.basket).reduce((sum, count) => sum + count, 0);
}

/** Zawartość kosza od najtańszych ryb. */
export function basketFish(
  save: HarbourSave,
  config: HarbourData,
): Array<{ fish: FishSpecies; count: number }> {
  return config.fish
    .filter((fish) => (save.basket[fish.id] ?? 0) > 0)
    .sort((a, b) => a.coins - b.coins)
    .map((fish) => ({ fish, count: save.basket[fish.id]! }));
}

export function basketValue(save: HarbourSave, config: HarbourData): number {
  return basketFish(save, config).reduce((sum, { fish, count }) => sum + fish.coins * count, 0);
}

/** Sprzedaje cały kosz; zwraca też zarobione monety. */
export function sellBasket(
  save: HarbourSave,
  config: HarbourData,
): { save: HarbourSave; coins: number } {
  return { save: { ...save, basket: {} }, coins: basketValue(save, config) };
}

export function canCook(save: HarbourSave, config: HarbourData, meal: HarbourMeal): boolean {
  return !save.meals[meal] && basketCount(save) >= config.meals[meal];
}

/** Gotuje posiłek z najtańszych ryb. */
export function cookMeal(save: HarbourSave, config: HarbourData, meal: HarbourMeal): HarbourSave {
  if (!canCook(save, config, meal)) return save;
  const basket = { ...save.basket };
  let needed = config.meals[meal];
  for (const { fish, count } of basketFish(save, config)) {
    const taken = Math.min(count, needed);
    needed -= taken;
    if (count === taken) delete basket[fish.id];
    else basket[fish.id] = count - taken;
    if (needed === 0) break;
  }
  return { ...save, basket, meals: { ...save.meals, [meal]: true } };
}

/** Posiłek działa raz: gra go zabiera na początku walki albo wyprawy. */
export function eatMeal(save: HarbourSave, meal: HarbourMeal): { save: HarbourSave; eaten: boolean } {
  if (!save.meals[meal]) return { save, eaten: false };
  return { save: { ...save, meals: { ...save.meals, [meal]: false } }, eaten: true };
}

/** Odkryte gatunki, np. 6 z 18. */
export function fishAlbumProgress(
  save: HarbourSave,
  config: HarbourData,
): { n: number; all: number } {
  return {
    n: config.fish.filter((fish) => save.album[fish.id] !== undefined).length,
    all: config.fish.length,
  };
}

/** Gatunki w kolejności albumu: strefa po strefie. */
export function albumFish(config: HarbourData): FishSpecies[] {
  return HARBOUR_ZONES.flatMap((zone) => config.fish.filter((fish) => fish.zone === zone));
}

export function harbourUpgradeOffer(
  save: HarbourSave,
  config: HarbourData,
  id: HarbourUpgradeId,
  coins: number,
  masteredWords: number,
): LevelOffer {
  return levelOffer(
    config.upgrades[id].prices,
    save.upgrades[id],
    config.upgrades.masteredWordsForTop,
    coins,
    masteredWords,
  );
}

/** Wielkość pola w %, sekundy zwijania albo liczba rzutów na danym poziomie. */
export function harbourUpgradeValue(
  config: HarbourData,
  id: HarbourUpgradeId,
  level: number,
): number {
  const { rod, reel, bait } = config.upgrades;
  const values = { rod: rod.zonePercent, reel: reel.seconds, bait: bait.casts }[id];
  return values[clampUpgradeLevel(level, values.length - 1)] ?? 0;
}

export function buyHarbourUpgrade(
  save: HarbourSave,
  config: HarbourData,
  id: HarbourUpgradeId,
  coins: number,
  masteredWords: number,
): { save: HarbourSave; coins: number; purchased: boolean } {
  const offer = harbourUpgradeOffer(save, config, id, coins, masteredWords);
  if (!offer.canBuy || offer.cost === null) return { save, coins, purchased: false };
  return {
    save: { ...save, upgrades: { ...save.upgrades, [id]: offer.nextLevel } },
    coins: coins - offer.cost,
    purchased: true,
  };
}
