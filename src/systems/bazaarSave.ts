/**
 * Postęp bazaru (W-147–W-149): gwiazdki, stali klienci i rozbudowa.
 * Monety są wspólne dla całej wioski i leżą w `SaveData.coins`.
 */

import type { BazaarConfig, BazaarUpgradeId, Regular } from './bazaarData';
import type { HarbourData } from './harbourData';
import { basketValue, type HarbourSave } from './harbourSave';
import type { Medal } from './mine';
import { clampUpgradeLevel, levelOffer, safeCount, type LevelOffer } from './upgrades';

export interface BazaarSave {
  /** Zdobyte gwiazdki straganu, 1–5. */
  stars: number;
  /** Id klienta → ile razy obsłużony bez pomyłki. */
  visits: Record<string, number>;
  bestStreak: number;
  upgrades: Record<BazaarUpgradeId, number>;
}

export function createEmptyBazaarSave(): BazaarSave {
  return { stars: 1, visits: {}, bestStreak: 0, upgrades: { awning: 0, tea: 0, sign: 0 } };
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Sprawdza zapis: nieznani klienci i złe wartości są pomijane (W-42). */
export function sanitizeBazaarSave(value: unknown, config: BazaarConfig): BazaarSave {
  const entry = record(value);
  const stored = record(entry.visits);
  const visits: Record<string, number> = {};
  for (const { id } of config.regulars) {
    const count = Math.min(safeCount(stored[id]), fullVisits(config));
    if (count > 0) visits[id] = count;
  }
  const upgrades = record(entry.upgrades);
  const level = (id: BazaarUpgradeId): number =>
    clampUpgradeLevel(upgrades[id], config.upgrades[id].prices.length);
  return {
    stars: Math.min(config.maxStars, Math.max(1, safeCount(entry.stars))),
    visits,
    bestStreak: safeCount(entry.bestStreak),
    upgrades: { awning: level('awning'), tea: level('tea'), sign: level('sign') },
  };
}

function fullVisits(config: BazaarConfig): number {
  return config.heartVisits[config.heartVisits.length - 1] ?? 0;
}

export function heartsOf(save: BazaarSave, config: BazaarConfig, id: string): number {
  const visits = save.visits[id] ?? 0;
  return config.heartVisits.filter((needed) => visits >= needed).length;
}

/** Ile dobrych obsług brakuje do następnego serca; 0 = serca są pełne. */
export function visitsToNextHeart(save: BazaarSave, config: BazaarConfig, id: string): number {
  const visits = save.visits[id] ?? 0;
  const next = config.heartVisits.find((needed) => visits < needed);
  return next === undefined ? 0 : next - visits;
}

export function isRegular(save: BazaarSave, config: BazaarConfig, id: string): boolean {
  return visitsToNextHeart(save, config, id) === 0;
}

/** Zapisuje dobrą obsługę; `gift` mówi, że właśnie zapełniły się serca. */
export function addVisit(
  save: BazaarSave,
  config: BazaarConfig,
  id: string,
): { save: BazaarSave; gift: boolean } {
  if (isRegular(save, config, id)) return { save, gift: false };
  const next = { ...save, visits: { ...save.visits, [id]: (save.visits[id] ?? 0) + 1 } };
  return { save: next, gift: isRegular(next, config, id) };
}

/** Klienci z pełnymi sercami, w kolejności albumu. */
export function regularCustomers(save: BazaarSave, config: BazaarConfig): Regular[] {
  return config.regulars.filter(({ id }) => isRegular(save, config, id));
}

export function regularsProgress(save: BazaarSave, config: BazaarConfig): { n: number; all: number } {
  return { n: regularCustomers(save, config).length, all: config.regulars.length };
}

export function bazaarMedal(save: BazaarSave, config: BazaarConfig, masteredWords: number): Medal {
  const { n } = regularsProgress(save, config);
  const { bronze, silver, gold, goldWords } = config.medals;
  if (n >= gold && masteredWords >= goldWords) return 'gold';
  if (n >= silver) return 'silver';
  return n >= bronze ? 'bronze' : 'none';
}

/** Kończy dzień: rekord serii i nowa gwiazdka po wystarczająco wielu dobrych obsługach. */
export function finishDay(
  save: BazaarSave,
  config: BazaarConfig,
  day: { readonly clean: number; readonly bestStreak: number },
): { save: BazaarSave; newStar: boolean; newRecord: boolean } {
  const newStar = day.clean >= config.starGoal && save.stars < config.maxStars;
  const newRecord = day.bestStreak > save.bestStreak;
  return {
    newStar,
    newRecord,
    save: {
      ...save,
      stars: save.stars + (newStar ? 1 : 0),
      bestStreak: Math.max(save.bestStreak, day.bestStreak),
    },
  };
}

/** Na bazarze ryby z przystani są droższe niż na pomoście. */
export function bazaarFishValue(
  harbour: HarbourSave,
  harbourData: HarbourData,
  config: BazaarConfig,
): number {
  return Math.floor(basketValue(harbour, harbourData) * (1 + config.fishBonusPercent / 100));
}

export function bazaarUpgradeOffer(
  save: BazaarSave,
  config: BazaarConfig,
  id: BazaarUpgradeId,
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

/** Procent cierpliwości, dzbanki herbaty albo procent napiwków na danym poziomie. */
export function bazaarUpgradeValue(config: BazaarConfig, id: BazaarUpgradeId, level: number): number {
  const { awning, tea, sign } = config.upgrades;
  const values = { awning: awning.patiencePercent, tea: tea.uses, sign: sign.tipPercent }[id];
  return values[clampUpgradeLevel(level, values.length - 1)] ?? 0;
}

export function buyBazaarUpgrade(
  save: BazaarSave,
  config: BazaarConfig,
  id: BazaarUpgradeId,
  coins: number,
  masteredWords: number,
): { save: BazaarSave; coins: number; purchased: boolean } {
  const offer = bazaarUpgradeOffer(save, config, id, coins, masteredWords);
  if (!offer.canBuy || offer.cost === null) return { save, coins, purchased: false };
  return {
    save: { ...save, upgrades: { ...save.upgrades, [id]: offer.nextLevel } },
    coins: coins - offer.cost,
    purchased: true,
  };
}
