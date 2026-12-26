import { describe, expect, it } from 'vitest';
import {
  albumProgress,
  arenaDeck,
  buyForgeUpgrade,
  cardWithQuality,
  createEmptyForgeSave,
  forgeMedal,
  forgeOffer,
  forgeUpgradeOffer,
  forgeUpgradeValue,
  forgedCard,
  oldRackRefund,
  isCardRevealed,
  qualityGain,
  raiseQuality,
  recordSentence,
  sanitizeForgeSave,
  type CardQuality,
  type ForgeSave,
} from '../src/systems/forgeAlbum';
import { countUpgradedCards, createDeck } from '../src/systems/deck';
import { CARDS, FORGE_DATA, STARTING_DECK } from '../src/systems/gameData';
import { createRng } from '../src/systems/rng';
import { SAVE_KEY, SAVE_VERSION, createEmptySave, loadSave, writeSave } from '../src/systems/save';
import type { DeckCard } from '../src/systems/types';

const empty = (): ForgeSave => createEmptyForgeSave(FORGE_DATA);
const card = (id: string) => CARDS.find((item) => item.id === id)!;

describe('album kuźni (W-128)', () => {
  it('na start 4 brązowe karty, następne odkrywają się po kolei', () => {
    const save = empty();
    expect(albumProgress(save, FORGE_DATA)).toEqual({ n: 4, all: 39 });
    expect(isCardRevealed(save, FORGE_DATA, 'kowadlo')).toBe(true);
    expect(isCardRevealed(save, FORGE_DATA, 'iskry')).toBe(false);
    expect(isCardRevealed(raiseQuality(save, 'kowadlo'), FORGE_DATA, 'iskry')).toBe(true);
    expect(isCardRevealed(save, FORGE_DATA, 'nie-ma')).toBe(false);
  });

  it('srebro wzmacnia główną liczbę, a złoto jeszcze premię sojuszu', () => {
    for (const item of CARDS) {
      expect(cardWithQuality(item, 0)).toEqual(item);
      expect(cardWithQuality(item, 1)).toEqual(item);
      const silver = cardWithQuality(item, 2);
      const gold = cardWithQuality(item, 3);
      const sum = (c: typeof item): number => c.damage + (c.effect?.value ?? 0);
      expect(sum(silver), item.id).toBe(sum(item) + 1);
      expect(silver.ally).toEqual(item.ally);
      expect(sum(gold)).toBe(sum(silver));
      expect(gold.ally?.value).toBe((item.ally?.value ?? 0) + 1);
    }
    expect(cardWithQuality(card('cios'), 2).damage).toBe(2);
    expect(cardWithQuality(card('zaslona'), 2).effect).toEqual({ type: 'shield', value: 3 });
  });

  it('powody blokady: zakryta karta, złoto, ruda', () => {
    const save = empty();
    const blocked = (s: ForgeSave, id: string, ore: number) =>
      forgeOffer(s, FORGE_DATA, id, ore).blockedBy;
    expect(blocked(save, 'mlot', 999)).toBe('hidden');
    expect(blocked(save, 'cios', 49)).toBe('ore');
    expect(forgeOffer(save, FORGE_DATA, 'cios', 30).oreMissing).toBe(20);
    expect(blocked(save, 'cios', 50)).toBeNull();
    const silver = raiseQuality(save, 'cios');
    expect(blocked(silver, 'cios', 119)).toBe('ore');
    expect(blocked(silver, 'cios', 120)).toBeNull();
    const gold = raiseQuality(silver, 'cios');
    expect(blocked(gold, 'cios', 999)).toBe('max');
    expect(raiseQuality(gold, 'cios')).toEqual(gold);
  });

  it('medal za 5 kart danej jakości', () => {
    const quality = (n: number, value: CardQuality): ForgeSave => ({
      ...empty(),
      quality: Object.fromEntries(CARDS.slice(0, n).map((item) => [item.id, value])),
    });
    expect(forgeMedal(empty(), FORGE_DATA)).toBe('none');
    expect(forgeMedal(quality(5, 1), FORGE_DATA)).toBe('bronze');
    expect(forgeMedal(quality(5, 2), FORGE_DATA)).toBe('silver');
    expect(forgeMedal(quality(4, 3), FORGE_DATA)).toBe('none');
    expect(forgeMedal(quality(5, 3), FORGE_DATA)).toBe('gold');
  });
});

describe('rozbudowa (W-130)', () => {
  it('zakup zmniejsza rudę, a najwyższy poziom wymaga 10 słówek', () => {
    const bought = buyForgeUpgrade(empty(), FORGE_DATA, 'bellows', 120, 0);
    expect(bought).toMatchObject({ ore: 20, purchased: true });
    expect(bought.save.upgrades.bellows).toBe(1);
    expect(forgeUpgradeOffer(bought.save, FORGE_DATA, 'bellows', 999, 9).blockedBy).toBe('words');
    const failed = buyForgeUpgrade(empty(), FORGE_DATA, 'hearth', 79, 0);
    expect(failed).toMatchObject({ ore: 79, purchased: false });
    expect([0, 1, 2, 3].map((n) => forgeUpgradeValue(FORGE_DATA, 'hearth', n))).toEqual([
      0, 20, 40, 60,
    ]);
  });
});

describe('zapis kuźni (W-131)', () => {
  it('wystygłe zdanie wraca do powtórki, gorące z niej znika', () => {
    let save = empty();
    for (let i = 0; i < 12; i += 1) save = recordSentence(save, FORGE_DATA, `z${String(i)}`, false);
    expect(save.retry).toHaveLength(FORGE_DATA.retryLimit);
    expect(save.retry[0]).toBe('z2');
    save = recordSentence(save, FORGE_DATA, 'z5', true);
    expect(save.retry).not.toContain('z5');
    expect(save.recent.at(-1)).toBe('z5');
    expect(save.recent).toHaveLength(FORGE_DATA.recentLimit);
  });

  it('uszkodzony zapis nie wywala gry i nie odbiera kart startowych', () => {
    for (const bad of [null, 'x', [], 5]) {
      expect(sanitizeForgeSave(bad, FORGE_DATA)).toEqual(empty());
    }
    const save = sanitizeForgeSave(
      {
        quality: { cios: 7, kowadlo: 2, smok: 3 },
        rack: ['kowadlo'],
        upgrades: { hearth: 99, bellows: -1, rack: 1 },
        retry: 'x',
      },
      FORGE_DATA,
    );
    expect(save.quality).toEqual({ ...empty().quality, kowadlo: 2 });
    expect(save).not.toHaveProperty('rack');
    expect(save.upgrades).toEqual({ hearth: 3, bellows: 0 });
    expect(save.retry).toEqual([]);
  });

  it('zapis z wersji 7 zachowuje postęp i dostaje kuźnię', () => {
    const old = {
      version: 7,
      records: { longestCombo: 9, fastestRunMs: null },
      words: {},
      mine: { ore: 77, upgrades: { pickaxe: 1, lamp: 0, support: 0 }, chapters: {} },
      mineTutorialSeen: true,
      days: {},
    };
    const storage = {
      getItem: (key: string) => (key === SAVE_KEY ? JSON.stringify(old) : null),
      setItem: () => undefined,
    };
    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.mine.ore).toBe(77);
    expect(save.records.longestCombo).toBe(9);
    expect(save.forge).toEqual(empty());
    expect(save.forgeTutorialSeen).toBe(false);
  });
});

describe('zwrot rudy za stojak (W-160)', () => {
  it('liczy cenę kupionych miejsc, a zły zapis daje 0', () => {
    expect([0, 1, 2].map((rack) => oldRackRefund({ upgrades: { rack } }))).toEqual([0, 120, 520]);
    for (const bad of [undefined, null, 'x', {}, { upgrades: null }, { upgrades: { rack: 'x' } }]) {
      expect(oldRackRefund(bad)).toBe(0);
    }
  });

  it('ruda wraca tylko raz', () => {
    let raw = JSON.stringify({
      ...createEmptySave(),
      mine: { ore: 30, upgrades: {}, chapters: {} },
      forge: { quality: { kowadlo: 3 }, rack: ['kowadlo'], upgrades: { hearth: 1, rack: 2 } },
    });
    const storage = {
      getItem: () => raw,
      setItem: (_key: string, value: string) => {
        raw = value;
      },
    };
    const first = loadSave(storage);
    expect(first.mine.ore).toBe(550);
    expect(first.forge.quality.kowadlo).toBe(3);
    expect(first.forge.upgrades.hearth).toBe(1);
    writeSave(first, storage);
    expect(loadSave(storage).mine.ore).toBe(550);
  });
});

describe('kute karty na arenie (W-160)', () => {
  const forge = {
    ...createEmptyForgeSave(FORGE_DATA),
    quality: { cios: 1, zaslona: 2, iskry: 3 } as const,
  };

  it('wykuta jakość działa od razu w talii startowej', () => {
    const cards = CARDS.map((item) => forgedCard(forge, item));
    const deck = createDeck(cards, STARTING_DECK, createRng(3));
    const find = (id: string) => deck.drawPile.filter((item) => item.card.id === id);
    expect(deck.drawPile).toHaveLength(STARTING_DECK.length);
    expect(find('cios')).toHaveLength(5);
    expect(find('zaslona')[0]?.card).toMatchObject({
      quality: 2,
      effect: { type: 'shield', value: 3 },
    });
  });

  it('trzy najlepsze wykute karty zastępują Uderzenia (W-161)', () => {
    const deck = (quality: Record<string, CardQuality>) =>
      arenaDeck({ ...forge, quality: { ...empty().quality, ...quality } }, FORGE_DATA, STARTING_DECK);
    expect(deck({})).toEqual(STARTING_DECK);
    const one = deck({ kowadlo: 1 });
    expect(one).toHaveLength(STARTING_DECK.length);
    expect(one).toContain('kowadlo');
    expect(one.filter((id) => id === 'cios')).toHaveLength(4);
    const many = deck({ kowadlo: 3, wlocznia: 1, sakiewka: 1, iskry: 2, ziola: 1 });
    expect(many.filter((id) => id === 'cios')).toHaveLength(2);
    expect(many).toEqual(expect.arrayContaining(['kowadlo', 'iskry', 'ziola', 'zaslona', 'grosz']));
    expect(many).not.toContain('sakiewka');
  });

  it('każda jakość ma ten sam próg 3 z 6 (W-162)', () => {
    expect(FORGE_DATA.qualities.map((item) => item.hotNeeded)).toEqual([3, 3, 3]);
    expect(FORGE_DATA.sentencesPerForging + 1).toBe(6);
  });

  it('liczy różne srebrne i złote karty w talii', () => {
    const upgraded = { ...forge, quality: { cios: 2, zaslona: 3, grosz: 1 } as const };
    const cards = CARDS.map((item) => forgedCard(upgraded, item));
    expect(countUpgradedCards(createDeck(cards, STARTING_DECK, createRng(3)))).toBe(2);
  });

  it('karta z nagrody ma jakość z albumu, a niewykuta zostaje zwykła', () => {
    const iskry = CARDS.find((card) => card.id === 'iskry')!;
    const targ = CARDS.find((card) => card.id === 'targ')!;
    expect(forgedCard(forge, iskry)).toMatchObject({ quality: 3, damage: iskry.damage + 1 });
    expect(forgedCard(forge, targ)).toBe(targ);
  });

  it('zapowiedź następnej jakości zgadza się z prawdziwą kartą', () => {
    const total = (card: DeckCard, type: string): number =>
      (type === 'damage' ? card.damage : 0) +
      (card.effect?.type === type ? card.effect.value : 0);
    for (const card of CARDS) {
      const silver = qualityGain(card, 1)!;
      expect(total(cardWithQuality(card, 1), silver.type)).toBe(silver.from);
      expect(total(cardWithQuality(card, 2), silver.type)).toBe(silver.to);
      const gold = qualityGain(card, 2)!;
      expect(cardWithQuality(card, 3).ally?.value).toBe(gold.to);
      expect(qualityGain(card, 0)).toBeNull();
      expect(qualityGain(card, 3)).toBeNull();
    }
  });
});
