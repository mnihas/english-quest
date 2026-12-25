/**
 * Postęp kuźni bez Phasera: album kart, rozbudowa, powtórki i medal
 * (W-128–W-131). Ruda jest wspólna z kopalnią (`mine.ore`).
 */

import type { Medal } from './mine';
import type {
  CardEffectType,
  DeckCard,
  FactionId,
  ForgeData,
  ForgeQualityData,
  ForgeUpgrades,
} from './types';
import { clampUpgradeLevel, levelOffer, safeCount, type LevelOffer } from './upgrades';

/** Jakość karty: 0 = niewykuta, 1 = brąz, 2 = srebro, 3 = złoto. */
export type CardQuality = 0 | 1 | 2 | 3;

export const FORGE_UPGRADE_IDS = ['hearth', 'bellows'] as const;
export type ForgeUpgradeId = (typeof FORGE_UPGRADE_IDS)[number];

export const FACTION_ORDER: readonly FactionId[] = ['kowale', 'straznicy', 'kupcy'];

/** Trwały postęp kuźni w `SaveData` (W-131). */
export interface ForgeSave {
  /** Id karty → jakość; brak wpisu = niewykuta. */
  quality: Record<string, CardQuality>;
  upgrades: ForgeUpgrades;
  /** Zdania do powtórki, od najstarszego. */
  retry: string[];
  /** Ostatnio kute zdania, od najstarszego. */
  recent: string[];
}

function asQuality(value: unknown): CardQuality {
  return value === 1 || value === 2 || value === 3 ? value : 0;
}

export function createEmptyForgeSave(config: ForgeData): ForgeSave {
  return {
    quality: Object.fromEntries(config.startingBronze.map((id) => [id, 1 as CardQuality])),
    upgrades: { hearth: 0, bellows: 0 },
    retry: [],
    recent: [],
  };
}

export function cardQuality(save: ForgeSave, cardId: string): CardQuality {
  return save.quality[cardId] ?? 0;
}

/** Ceny miejsc na dawnym stojaku (do W-160). */
const OLD_RACK_PRICES = [120, 400] as const;

/** Ruda do zwrotu ze starego zapisu za miejsca na stojaku, którego już nie ma (W-160). */
export function oldRackRefund(value: unknown): number {
  const upgrades = (value as { upgrades?: { rack?: unknown } | null } | null | undefined)?.upgrades;
  const level = clampUpgradeLevel(upgrades?.rack, OLD_RACK_PRICES.length);
  return OLD_RACK_PRICES.slice(0, level).reduce((sum, price) => sum + price, 0);
}

/** Sprawdza zapis: nieznane karty i złe wartości są pomijane (W-42). */
export function sanitizeForgeSave(value: unknown, config: ForgeData): ForgeSave {
  const empty = createEmptyForgeSave(config);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return empty;
  const entry = value as Partial<Record<keyof ForgeSave, unknown>>;
  const record = (item: unknown): Record<string, unknown> =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? (item as Record<string, unknown>)
      : {};
  const strings = (item: unknown, limit: number): string[] =>
    Array.isArray(item)
      ? [...new Set(item.filter((id): id is string => typeof id === 'string'))].slice(-limit)
      : [];

  const storedQuality = record(entry.quality);
  const quality: Record<string, CardQuality> = {};
  for (const id of Object.values(config.albumOrder).flat()) {
    const best = Math.max(asQuality(storedQuality[id]), empty.quality[id] ?? 0);
    if (best > 0) quality[id] = asQuality(best);
  }
  const storedUpgrades = record(entry.upgrades);
  const upgrades: ForgeUpgrades = {
    hearth: clampUpgradeLevel(storedUpgrades.hearth, config.upgrades.hearth.prices.length),
    bellows: clampUpgradeLevel(storedUpgrades.bellows, config.upgrades.bellows.prices.length),
  };
  return {
    quality,
    upgrades,
    retry: strings(entry.retry, config.retryLimit),
    recent: strings(entry.recent, config.recentLimit),
  };
}

/** Karta odkrywa się, gdy poprzednia w wierszu drużyny jest co najmniej brązowa. */
export function isCardRevealed(save: ForgeSave, config: ForgeData, cardId: string): boolean {
  const row = Object.values(config.albumOrder).find((ids) => ids.includes(cardId));
  if (row === undefined) return false;
  const index = row.indexOf(cardId);
  return index === 0 || cardQuality(save, cardId) > 0 || cardQuality(save, row[index - 1]!) > 0;
}

/** Srebro: +1 do głównej liczby. Złoto: jeszcze +1 do premii sojuszu (W-128). */
export function cardWithQuality(card: DeckCard, quality: CardQuality): DeckCard {
  if (quality < 2) return card;
  const stronger: DeckCard =
    card.damage > 0 || card.effect === null
      ? { ...card, damage: card.damage + 1 }
      : { ...card, effect: { ...card.effect, value: card.effect.value + 1 } };
  if (quality < 3 || stronger.ally === null) return stronger;
  return { ...stronger, ally: { ...stronger.ally, value: stronger.ally.value + 1 } };
}

/** Co zmienia następna jakość: liczba karty albo jej premii sojuszu. */
export interface QualityGain {
  readonly type: CardEffectType;
  readonly from: number;
  readonly to: number;
  readonly ally: boolean;
}

/** Null dla brązu, który tylko wprowadza kartę do gry, i dla złotej karty. */
export function qualityGain(card: DeckCard, current: CardQuality): QualityGain | null {
  if (current === 1) {
    const type = card.damage > 0 || card.effect === null ? 'damage' : card.effect.type;
    const effect = card.effect?.type === type ? card.effect.value : 0;
    const from = (type === 'damage' ? card.damage : 0) + effect;
    return { type, from, to: from + 1, ally: false };
  }
  if (current === 2 && card.ally !== null) {
    return { type: card.ally.type, from: card.ally.value, to: card.ally.value + 1, ally: true };
  }
  return null;
}

/** Karta z albumu na arenę: silniejsza i z kolorem jakości na ramce (W-160). */
export function forgedCard(save: ForgeSave, card: DeckCard): DeckCard {
  const quality = cardQuality(save, card.id);
  return quality === 0 ? card : { ...cardWithQuality(card, quality), quality };
}

/**
 * Wykute karty spoza talii startowej, które wchodzą do niej same (W-161): najwyżej
 * `deckSlots`, najpierw najlepsza jakość, a przy remisie karta dalsza w wierszu albumu.
 */
export function forgedDeckCards(
  save: ForgeSave,
  config: ForgeData,
  startingDeck: readonly string[],
): string[] {
  const position = (id: string): number =>
    Math.max(...Object.values(config.albumOrder).map((row) => row.indexOf(id)));
  return Object.values(config.albumOrder)
    .flat()
    .filter((id) => cardQuality(save, id) > 0 && !startingDeck.includes(id))
    .sort(
      (a, b) => cardQuality(save, b) - cardQuality(save, a) || position(b) - position(a),
    )
    .slice(0, config.deckSlots);
}

/** Talia na start areny: wykute karty zastępują po jednym Uderzeniu, liczba kart bez zmian (W-161). */
export function arenaDeck(
  save: ForgeSave,
  config: ForgeData,
  startingDeck: readonly string[],
): string[] {
  const waiting = forgedDeckCards(save, config, startingDeck);
  return startingDeck.map((id) => (id === config.replacedCard ? (waiting.shift() ?? id) : id));
}

/** Co jest potrzebne, żeby wykuć następną jakość karty. */
export interface ForgeOffer {
  readonly cardId: string;
  readonly current: CardQuality;
  /** Dane następnej jakości; null = karta jest już złota. */
  readonly next: ForgeQualityData | null;
  readonly blockedBy: 'hidden' | 'max' | 'ore' | null;
  readonly oreMissing: number;
}

/** Kolejność powodów: zakryta karta, złoto, ruda. */
export function forgeOffer(
  save: ForgeSave,
  config: ForgeData,
  cardId: string,
  ore: number,
): ForgeOffer {
  const current = cardQuality(save, cardId);
  const next = config.qualities[current] ?? null;
  const oreMissing = Math.max(0, (next?.cost ?? 0) - safeCount(ore));
  let blockedBy: ForgeOffer['blockedBy'] = null;
  if (!isCardRevealed(save, config, cardId)) blockedBy = 'hidden';
  else if (next === null) blockedBy = 'max';
  else if (oreMissing > 0) blockedBy = 'ore';
  return { cardId, current, next, blockedBy, oreMissing };
}

/** Udane kucie: karta ma jakość o jeden wyższą. */
export function raiseQuality(save: ForgeSave, cardId: string): ForgeSave {
  const next = asQuality(cardQuality(save, cardId) + 1);
  return next === 0 ? save : { ...save, quality: { ...save.quality, [cardId]: next } };
}

/** Zapamiętuje zdanie po kuciu: gorące znika z powtórek, wystygłe do nich trafia. */
export function recordSentence(
  save: ForgeSave,
  config: Pick<ForgeData, 'retryLimit' | 'recentLimit'>,
  sentenceId: string,
  hot: boolean,
): ForgeSave {
  const without = (list: readonly string[]): string[] => list.filter((id) => id !== sentenceId);
  return {
    ...save,
    retry: hot ? without(save.retry) : [...without(save.retry), sentenceId].slice(-config.retryLimit),
    recent: [...without(save.recent), sentenceId].slice(-config.recentLimit),
  };
}

/** Suma jakości wszystkich kart, np. 7 z 39. */
export function albumProgress(save: ForgeSave, config: ForgeData): { n: number; all: number } {
  const ids = Object.values(config.albumOrder).flat();
  return {
    n: ids.reduce((sum, id) => sum + cardQuality(save, id), 0),
    all: ids.length * config.qualities.length,
  };
}

/** Medal kuźni: 5 kart co najmniej brązowych, srebrnych albo złotych. */
export function forgeMedal(save: ForgeSave, config: ForgeData): Medal {
  const count = (quality: number): number =>
    Object.values(save.quality).filter((item) => item >= quality).length;
  if (count(3) >= config.medalCards) return 'gold';
  if (count(2) >= config.medalCards) return 'silver';
  return count(1) >= config.medalCards ? 'bronze' : 'none';
}

export function forgeUpgradeOffer(
  save: ForgeSave,
  config: ForgeData,
  id: ForgeUpgradeId,
  ore: number,
  masteredWords: number,
): LevelOffer {
  return levelOffer(
    config.upgrades[id].prices,
    save.upgrades[id],
    config.upgrades.masteredWordsForTop,
    ore,
    masteredWords,
  );
}

/** Wartość ulepszenia na danym poziomie: % czasu albo użycia miecha. */
export function forgeUpgradeValue(config: ForgeData, id: ForgeUpgradeId, level: number): number {
  const { hearth, bellows } = config.upgrades;
  const values = { hearth: hearth.timePercent, bellows: bellows.uses }[id];
  return values[clampUpgradeLevel(level, values.length - 1)] ?? 0;
}

export function buyForgeUpgrade(
  save: ForgeSave,
  config: ForgeData,
  id: ForgeUpgradeId,
  ore: number,
  masteredWords: number,
): { save: ForgeSave; ore: number; purchased: boolean } {
  const offer = forgeUpgradeOffer(save, config, id, ore, masteredWords);
  if (!offer.canBuy || offer.cost === null) return { save, ore, purchased: false };
  return {
    save: { ...save, upgrades: { ...save.upgrades, [id]: offer.nextLevel } },
    ore: ore - offer.cost,
    purchased: true,
  };
}
