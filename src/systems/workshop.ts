/**
 * Warsztat przy kopalni (W-111): zakup ulepszeń za rudę i liczby kopalni
 * po ulepszeniach. Wszystkie ceny, poziomy i wartości leżą w `mine.json`
 * (`workshop`), a ten moduł jest czystym TypeScriptem bez Phasera.
 */

import type { MineSaveState, MineConfig } from './mine';
import type { MineData, MineUpgrades, WorkshopData } from './types';

/** Identyfikatory trzech ulepszeń w kolejności z ekranu warsztatu. */
export const UPGRADE_IDS = ['pickaxe', 'lamp', 'support'] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

/** Powód, dla którego nie da się kupić następnego poziomu. */
export type UpgradeBlock = 'max' | 'words' | 'ore';

export function createEmptyUpgrades(): MineUpgrades {
  return { pickaxe: 0, lamp: 0, support: 0 };
}

function upgradePrices(workshop: WorkshopData, id: UpgradeId): readonly number[] {
  if (id === 'pickaxe') return workshop.pickaxe.prices;
  if (id === 'lamp') return workshop.lamp.prices;
  return workshop.support.prices;
}

/** Najwyższy poziom ulepszenia (liczba cen w `mine.json`). */
export function upgradeMaxLevel(workshop: WorkshopData, id: UpgradeId): number {
  return upgradePrices(workshop, id).length;
}

/** Ogranicza poziom do 0..max (uszkodzone wartości dają 0). */
export function clampUpgradeLevel(level: unknown, maxLevel: number): number {
  const max = Math.max(0, Math.floor(maxLevel));
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0) return 0;
  return Math.min(max, level);
}

/** Cena przejścia z `currentLevel` na następny poziom albo null na szczycie. */
export function upgradePrice(
  workshop: WorkshopData,
  id: UpgradeId,
  currentLevel: number,
): number | null {
  const max = upgradeMaxLevel(workshop, id);
  const level = clampUpgradeLevel(currentLevel, max);
  if (level >= max) return null;
  return upgradePrices(workshop, id)[level] ?? null;
}

/** Sprawdza zapis ulepszeń: złe liczby dają 0, za duże — najwyższy poziom (W-42). */
export function sanitizeUpgrades(value: unknown, workshop: WorkshopData): MineUpgrades {
  const record =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  return {
    pickaxe: clampUpgradeLevel(record.pickaxe, upgradeMaxLevel(workshop, 'pickaxe')),
    lamp: clampUpgradeLevel(record.lamp, upgradeMaxLevel(workshop, 'lamp')),
    support: clampUpgradeLevel(record.support, upgradeMaxLevel(workshop, 'support')),
  };
}

export interface UpgradeOffer {
  readonly id: UpgradeId;
  /** Kupiony poziom (0 = brak). */
  readonly level: number;
  readonly maxLevel: number;
  readonly nextLevel: number;
  /** Cena następnego poziomu; null = najwyższy poziom. */
  readonly cost: number | null;
  /** Ile opanowanych słówek krainy wymaga następny poziom (0 = nie wymaga). */
  readonly wordsNeeded: number;
  readonly masteredWords: number;
  readonly wordsMissing: number;
  readonly ore: number;
  readonly oreMissing: number;
  /** null = można kupić. */
  readonly blockedBy: UpgradeBlock | null;
  readonly canBuy: boolean;
}

/**
 * Stan jednego ulepszenia: cena, brak rudy, brak słówek i powód blokady.
 * Kolejność sprawdzania: najwyższy poziom, potem słówka, na końcu ruda
 * (docs/UI.md 5.5 — „brakuje słówek” sprawdzane pierwsze).
 */
export function upgradeOffer(
  config: Pick<MineData, 'workshop'>,
  upgrades: MineUpgrades,
  id: UpgradeId,
  ore: number,
  masteredWords: number,
): UpgradeOffer {
  const workshop = config.workshop;
  const maxLevel = upgradeMaxLevel(workshop, id);
  const level = clampUpgradeLevel(upgrades[id], maxLevel);
  const safeOre = typeof ore === 'number' && Number.isFinite(ore) ? Math.max(0, Math.floor(ore)) : 0;
  const safeMastered =
    typeof masteredWords === 'number' && Number.isFinite(masteredWords)
      ? Math.max(0, Math.floor(masteredWords))
      : 0;

  if (level >= maxLevel) {
    return {
      id,
      level,
      maxLevel,
      nextLevel: level,
      cost: null,
      wordsNeeded: 0,
      masteredWords: safeMastered,
      wordsMissing: 0,
      ore: safeOre,
      oreMissing: 0,
      blockedBy: 'max',
      canBuy: false,
    };
  }

  const nextLevel = level + 1;
  const cost = upgradePrices(workshop, id)[level] ?? 0;
  const wordsNeeded = nextLevel === maxLevel ? workshop.masteredWordsForTop : 0;
  const wordsMissing = Math.max(0, wordsNeeded - safeMastered);
  const oreMissing = Math.max(0, cost - safeOre);
  let blockedBy: UpgradeBlock | null = null;
  if (wordsMissing > 0) blockedBy = 'words';
  else if (oreMissing > 0) blockedBy = 'ore';

  return {
    id,
    level,
    maxLevel,
    nextLevel,
    cost,
    wordsNeeded,
    masteredWords: safeMastered,
    wordsMissing,
    ore: safeOre,
    oreMissing,
    blockedBy,
    canBuy: blockedBy === null,
  };
}

export interface UpgradePurchase {
  readonly purchased: boolean;
  readonly blockedBy: UpgradeBlock | null;
  /** Nowy stan kopalni po zakupie (albo stary, gdy się nie udało). */
  readonly mine: MineSaveState;
  readonly offer: UpgradeOffer;
}

/**
 * Kupuje następny poziom ulepszenia za rudę. Jeden zakup = od razu nowy
 * stan; zapisem zajmuje się scena (W-111). Kupionego nie da się stracić.
 */
export function buyUpgrade(
  mine: MineSaveState,
  id: UpgradeId,
  config: Pick<MineData, 'workshop'>,
  masteredWords: number,
): UpgradePurchase {
  const offer = upgradeOffer(config, mine.upgrades, id, mine.ore, masteredWords);
  if (!offer.canBuy || offer.cost === null) {
    return { purchased: false, blockedBy: offer.blockedBy, mine, offer };
  }
  return {
    purchased: true,
    blockedBy: null,
    mine: {
      ...mine,
      ore: mine.ore - offer.cost,
      upgrades: { ...mine.upgrades, [id]: offer.nextLevel },
    },
    offer,
  };
}

/** Liczby kopalni po ulepszeniach używane w wyprawie i samouczku (W-111). */
export interface MineNumbers {
  /** Dodatkowy procent rudy (0, 25, 50, 100). */
  readonly orePercent: number;
  /** Czas lampy na słowo (sekundy). */
  readonly wordSeconds: number;
  /** Czas lampy na zdanie z luką (sekundy). */
  readonly sentenceSeconds: number;
  /** Pęknięcia do zawalenia (3, 4, 5). */
  readonly cracksToCollapse: number;
}

/** Czysta funkcja: co dają kupione ulepszenia (bez zmiany `mine.json`). */
export function mineNumbers(config: MineData, upgrades: MineUpgrades): MineNumbers {
  const workshop = config.workshop;
  const pickaxe = clampUpgradeLevel(
    upgrades.pickaxe,
    upgradeMaxLevel(workshop, 'pickaxe'),
  );
  const lamp = clampUpgradeLevel(upgrades.lamp, upgradeMaxLevel(workshop, 'lamp'));
  const support = clampUpgradeLevel(
    upgrades.support,
    upgradeMaxLevel(workshop, 'support'),
  );
  return {
    orePercent: workshop.pickaxe.orePercent[pickaxe] ?? 0,
    wordSeconds: config.lampSeconds + (workshop.lamp.wordBonusSeconds[lamp] ?? 0),
    sentenceSeconds: config.sentenceSeconds + (workshop.lamp.sentenceBonusSeconds[lamp] ?? 0),
    cracksToCollapse: workshop.support.cracks[support] ?? config.cracksToCollapse,
  };
}

/** Konfiguracja kopalni z liczbami po ulepszeniach (dla `oreForLevel` i `buildRound`). */
export function mineWithUpgrades(config: MineData, upgrades: MineUpgrades): MineConfig {
  const numbers = mineNumbers(config, upgrades);
  return {
    ...config,
    orePercent: numbers.orePercent,
    lampSeconds: numbers.wordSeconds,
    sentenceSeconds: numbers.sentenceSeconds,
    cracksToCollapse: numbers.cracksToCollapse,
  };
}

/** Wartość pokazywana na karcie warsztatu dla danego poziomu. */
export function upgradeDisplayValue(
  config: Pick<MineData, 'lampSeconds' | 'workshop'>,
  id: UpgradeId,
  level: number,
): number {
  const workshop = config.workshop;
  const max = upgradeMaxLevel(workshop, id);
  const safe = clampUpgradeLevel(level, max);
  if (id === 'pickaxe') return workshop.pickaxe.orePercent[safe] ?? 0;
  if (id === 'lamp') return config.lampSeconds + (workshop.lamp.wordBonusSeconds[safe] ?? 0);
  return workshop.support.cracks[safe] ?? 0;
}

export interface UpgradeBadge {
  readonly id: UpgradeId;
  readonly level: number;
  /** Zysk względem kopalni bez ulepszeń: % rudy, sekundy na słowo, pęknięcia. */
  readonly gain: number;
}

/** Kupione ulepszenia do pokazania w czasie wyprawy (W-120); niekupionych nie ma. */
export function upgradeBadges(
  config: Pick<MineData, 'lampSeconds' | 'workshop'>,
  upgrades: MineUpgrades,
): UpgradeBadge[] {
  return UPGRADE_IDS.map((id) => {
    const level = clampUpgradeLevel(upgrades[id], upgradeMaxLevel(config.workshop, id));
    const gain = upgradeDisplayValue(config, id, level) - upgradeDisplayValue(config, id, 0);
    return { id, level, gain };
  }).filter((badge) => badge.level > 0);
}

/** Czy choć jedno ulepszenie da się teraz kupić (zielony przycisk „Warsztat”). */
export function canBuyAnyUpgrade(
  config: Pick<MineData, 'workshop'>,
  upgrades: MineUpgrades,
  ore: number,
  masteredWords: number,
): boolean {
  return UPGRADE_IDS.some(
    (id) => upgradeOffer(config, upgrades, id, ore, masteredWords).canBuy,
  );
}
