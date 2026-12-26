import { describe, expect, it } from 'vitest';
import { MINE_DATA, chapterWords, sentencesUpToChapter } from '../src/systems/gameData';
import {
  answerMineRock,
  createEmptyMineState,
  oreForLevel,
  startMineRun,
} from '../src/systems/mine';
import { WORKSHOP_ART, workshopArtBuffer } from '../src/systems/workshopArt';
import {
  UPGRADE_IDS,
  buyUpgrade,
  canBuyAnyUpgrade,
  clampUpgradeLevel,
  createEmptyUpgrades,
  mineNumbers,
  mineWithUpgrades,
  sanitizeUpgrades,
  upgradeDisplayValue,
  upgradeMaxLevel,
  upgradeOffer,
  upgradeBadges,
  upgradePrice,
} from '../src/systems/workshop';
import type { MineUpgrades } from '../src/systems/types';
import { createRng } from '../src/systems/rng';

/** Rozdział 3 bez powtórek: samo zachowanie kopalni, bez losowania 3:1. */
const MINE_WORDS = chapterWords(3);
const MINE_SENTENCES = sentencesUpToChapter(3).filter((sentence) => sentence.unit === 3);

const WORKSHOP = MINE_DATA.workshop;

function upgrades(overrides: Partial<MineUpgrades> = {}): MineUpgrades {
  return { ...createEmptyUpgrades(), ...overrides };
}

describe('liczby warsztatu w mine.json (W-111)', () => {
  it('ma ceny, poziomy i wartości z wymagania', () => {
    expect(WORKSHOP.masteredWordsForTop).toBe(10);
    expect(WORKSHOP.pickaxe.prices).toEqual([60, 200, 600]);
    expect(WORKSHOP.pickaxe.orePercent).toEqual([0, 25, 50, 100]);
    expect(WORKSHOP.lamp.prices).toEqual([80, 250, 700, 1500, 3000]);
    expect(WORKSHOP.lamp.wordBonusSeconds).toEqual([0, 2, 4, 6, 8, 10]);
    expect(WORKSHOP.lamp.sentenceBonusSeconds).toEqual([0, 4, 8, 12, 16, 20]);
    expect(WORKSHOP.support.prices).toEqual([150, 500]);
    expect(WORKSHOP.support.cracks).toEqual([3, 4, 5]);
    expect(upgradeMaxLevel(WORKSHOP, 'pickaxe')).toBe(3);
    expect(upgradeMaxLevel(WORKSHOP, 'lamp')).toBe(5);
    expect(upgradeMaxLevel(WORKSHOP, 'support')).toBe(2);
    expect(UPGRADE_IDS).toEqual(['pickaxe', 'lamp', 'support']);
  });
});

describe('ruda z kilofem (W-111)', () => {
  it('dodaje procent rudy i zaokrągla w górę', () => {
    expect(oreForLevel(1, MINE_DATA, 0)).toBe(1);
    expect(oreForLevel(1, MINE_DATA, 25)).toBe(2);
    expect(oreForLevel(4, MINE_DATA, 25)).toBe(5);
    expect(oreForLevel(5, MINE_DATA, 0)).toBe(15);
    expect(oreForLevel(5, MINE_DATA, 25)).toBe(19);
    expect(oreForLevel(5, MINE_DATA, 50)).toBe(23);
    expect(oreForLevel(5, MINE_DATA, 100)).toBe(30);
    expect(oreForLevel(0, MINE_DATA, 100)).toBe(0);
  });

  it('czyta orePercent z konfiguracji po ulepszeniach', () => {
    const base = mineWithUpgrades(MINE_DATA, upgrades());
    expect(oreForLevel(4, base)).toBe(4);
    const bronze = mineWithUpgrades(MINE_DATA, upgrades({ pickaxe: 1 }));
    expect(oreForLevel(4, bronze)).toBe(5);
    const gold = mineWithUpgrades(MINE_DATA, upgrades({ pickaxe: 3 }));
    expect(oreForLevel(5, gold)).toBe(30);
  });
});

describe('liczby kopalni po ulepszeniach (W-111)', () => {
  it('bez ulepszeń zostają liczby z mine.json', () => {
    expect(mineNumbers(MINE_DATA, upgrades())).toEqual({
      orePercent: 0,
      wordSeconds: 10,
      sentenceSeconds: 20,
      cracksToCollapse: 3,
    });
  });

  it('kilof daje +25%, +50% i +100% rudy', () => {
    expect(mineNumbers(MINE_DATA, upgrades({ pickaxe: 1 })).orePercent).toBe(25);
    expect(mineNumbers(MINE_DATA, upgrades({ pickaxe: 2 })).orePercent).toBe(50);
    expect(mineNumbers(MINE_DATA, upgrades({ pickaxe: 3 })).orePercent).toBe(100);
  });

  it('lampa daje +2 s na słowo i +4 s na zdanie za każdy poziom', () => {
    expect(mineNumbers(MINE_DATA, upgrades({ lamp: 1 }))).toMatchObject({
      wordSeconds: 12,
      sentenceSeconds: 24,
    });
    expect(mineNumbers(MINE_DATA, upgrades({ lamp: 2 }))).toMatchObject({
      wordSeconds: 14,
      sentenceSeconds: 28,
    });
    expect(mineNumbers(MINE_DATA, upgrades({ lamp: 3 }))).toMatchObject({
      wordSeconds: 16,
      sentenceSeconds: 32,
    });
    expect(mineNumbers(MINE_DATA, upgrades({ lamp: 4 }))).toMatchObject({
      wordSeconds: 18,
      sentenceSeconds: 36,
    });
    expect(mineNumbers(MINE_DATA, upgrades({ lamp: 5 }))).toMatchObject({
      wordSeconds: 20,
      sentenceSeconds: 40,
    });
  });

  it('podpora zmienia zawalenie na 4, potem 5 pęknięć', () => {
    expect(mineNumbers(MINE_DATA, upgrades({ support: 1 })).cracksToCollapse).toBe(4);
    expect(mineNumbers(MINE_DATA, upgrades({ support: 2 })).cracksToCollapse).toBe(5);
  });

  it('zbyt duże poziomy są ograniczane do najwyższych', () => {
    const numbers = mineNumbers(
      MINE_DATA,
      { pickaxe: 99, lamp: 99, support: 99 },
    );
    expect(numbers).toEqual({
      orePercent: 100,
      wordSeconds: 20,
      sentenceSeconds: 40,
      cracksToCollapse: 5,
    });
  });

  it('mineWithUpgrades podmienia czas lampy i pęknięcia, resztę zostawia', () => {
    const config = mineWithUpgrades(
      MINE_DATA,
      upgrades({ pickaxe: 1, lamp: 1, support: 1 }),
    );
    expect(config.lampSeconds).toBe(12);
    expect(config.sentenceSeconds).toBe(24);
    expect(config.cracksToCollapse).toBe(4);
    expect(config.orePercent).toBe(25);
    expect(config.goldEvery).toBe(MINE_DATA.goldEvery);
    expect(config.workshop).toBe(MINE_DATA.workshop);
  });

  it('wartości na karcie warsztatu zgadzają się z tabelą UI', () => {
    expect([0, 1, 2, 3].map((level) => upgradeDisplayValue(MINE_DATA, 'pickaxe', level))).toEqual([
      0, 25, 50, 100,
    ]);
    expect([0, 1, 2, 3, 4, 5].map((level) => upgradeDisplayValue(MINE_DATA, 'lamp', level))).toEqual([
      10, 12, 14, 16, 18, 20,
    ]);
    expect([0, 1, 2].map((level) => upgradeDisplayValue(MINE_DATA, 'support', level))).toEqual([
      3, 4, 5,
    ]);
  });

  it('w czasie wyprawy widać tylko kupione ulepszenia i ich zysk (W-120)', () => {
    expect(upgradeBadges(MINE_DATA, upgrades())).toEqual([]);
    expect(upgradeBadges(MINE_DATA, upgrades({ lamp: 2 }))).toEqual([{ id: 'lamp', level: 2, gain: 4 }]);
    expect(upgradeBadges(MINE_DATA, upgrades({ pickaxe: 3, lamp: 3, support: 2 }))).toEqual([
      { id: 'pickaxe', level: 3, gain: 100 },
      { id: 'lamp', level: 3, gain: 6 },
      { id: 'support', level: 2, gain: 2 },
    ]);
  });
});

describe('wyprawa z ulepszeniami (W-111)', () => {
  function context(upgrades: MineUpgrades) {
    return {
      config: mineWithUpgrades(MINE_DATA, upgrades),
      chapter: 3,
    words: MINE_WORDS,
      sentences: MINE_SENTENCES,
      demonstratives: true,
      progress: {},
      rng: createRng(31),
    };
  }

  function wrongIndex(run: ReturnType<typeof startMineRun>): number {
    return run.round!.rocks.findIndex((rock) => !rock.correct);
  }

  it('z podporą 1 strop wali się po 4 pęknięciach, z podporą 2 po 5', () => {
    const ctx1 = context(upgrades({ support: 1 }));
    let run = startMineRun(ctx1, 1);
    for (let hit = 1; hit <= 3; hit += 1) {
      const result = answerMineRock(run, ctx1, wrongIndex(run));
      expect(result.collapsed, `pęknięcie ${String(hit)}`).toBe(false);
      run = result.run;
    }
    const fourth = answerMineRock(run, ctx1, wrongIndex(run));
    expect(fourth.collapsed).toBe(true);
    expect(fourth.run.cracks).toBe(4);

    const ctx2 = context(upgrades({ support: 2 }));
    let run2 = startMineRun(ctx2, 1);
    for (let hit = 1; hit <= 4; hit += 1) {
      const result = answerMineRock(run2, ctx2, wrongIndex(run2));
      expect(result.collapsed, `pęknięcie ${String(hit)}`).toBe(false);
      run2 = result.run;
    }
    const fifth = answerMineRock(run2, ctx2, wrongIndex(run2));
    expect(fifth.collapsed).toBe(true);
    expect(fifth.run.cracks).toBe(5);
  });

  it('lampa z ulepszeniem daje 12 s na słowo i 24 s na zdanie', () => {
    const ctx = context(upgrades({ lamp: 1 }));
    expect(startMineRun(ctx, 11).round?.timeLimitSeconds).toBe(12);
    expect(startMineRun(ctx, 22).round?.timeLimitSeconds).toBe(24);
  });

  it('kilof 1 daje więcej rudy za dobrą skałę', () => {
    const ctx = context(upgrades({ pickaxe: 1 }));
    const run = startMineRun(ctx, 4);
    const index = run.round!.rocks.findIndex((rock) => rock.correct);
    const result = answerMineRock(run, ctx, index);
    expect(result.oreGained).toBe(5);
    expect(result.run.ore).toBe(5);
  });
});

describe('zakup ulepszeń (W-111)', () => {
  it('można kupić, gdy jest dość rudy i nie ma wymogu słówek', () => {
    const offer = upgradeOffer(MINE_DATA, upgrades(), 'pickaxe', 60, 0);
    expect(offer).toMatchObject({
      level: 0,
      nextLevel: 1,
      maxLevel: 3,
      cost: 60,
      wordsNeeded: 0,
      oreMissing: 0,
      blockedBy: null,
      canBuy: true,
    });
    expect(upgradePrice(WORKSHOP, 'pickaxe', 0)).toBe(60);
    expect(upgradePrice(WORKSHOP, 'pickaxe', 2)).toBe(600);
    expect(upgradePrice(WORKSHOP, 'pickaxe', 3)).toBeNull();
  });

  it('brak rudy blokuje zakup i mówi, ile brakuje', () => {
    const offer = upgradeOffer(MINE_DATA, upgrades(), 'pickaxe', 59, 0);
    expect(offer.blockedBy).toBe('ore');
    expect(offer.oreMissing).toBe(1);
    expect(offer.canBuy).toBe(false);
    expect(offer.wordsMissing).toBe(0);
  });

  it('ostatni poziom wymaga 10 opanowanych słówek (sprawdzane przed rudą)', () => {
    const mine = { ...createEmptyMineState(), ore: 0 };
    const offer = upgradeOffer(
      MINE_DATA,
      upgrades({ pickaxe: 2 }),
      'pickaxe',
      0,
      9,
    );
    expect(offer.wordsNeeded).toBe(10);
    expect(offer.masteredWords).toBe(9);
    expect(offer.wordsMissing).toBe(1);
    expect(offer.blockedBy).toBe('words');
    expect(offer.oreMissing).toBe(600);
    expect(offer.canBuy).toBe(false);

    const ready = upgradeOffer(MINE_DATA, upgrades({ pickaxe: 2 }), 'pickaxe', 600, 10);
    expect(ready.wordsMissing).toBe(0);
    expect(ready.blockedBy).toBeNull();
    expect(ready.canBuy).toBe(true);
    expect(mine.ore).toBe(0);
  });

  it('najwyższy poziom pokazuje „Najwyższy poziom!” zamiast ceny', () => {
    for (const id of UPGRADE_IDS) {
      const max = upgradeMaxLevel(WORKSHOP, id);
      const offer = upgradeOffer(MINE_DATA, upgrades({ [id]: max }), id, 99999, 99);
      expect(offer.blockedBy, id).toBe('max');
      expect(offer.cost, id).toBeNull();
      expect(offer.canBuy, id).toBe(false);
    }
  });

  it('zakup odejmuje rudę i podnosi poziom tylko jednego ulepszenia', () => {
    const before = { ...createEmptyMineState(), ore: 100, upgrades: upgrades({ lamp: 1 }) };
    const result = buyUpgrade(before, 'pickaxe', MINE_DATA, 0);
    expect(result.purchased).toBe(true);
    expect(result.blockedBy).toBeNull();
    expect(result.mine.ore).toBe(40);
    expect(result.mine.upgrades).toEqual({ pickaxe: 1, lamp: 1, support: 0 });
    expect(result.offer.nextLevel).toBe(1);
    // Stary stan zostaje bez zmian.
    expect(before.ore).toBe(100);
    expect(before.upgrades).toEqual({ pickaxe: 0, lamp: 1, support: 0 });
  });

  it('zablokowany zakup niczego nie zmienia', () => {
    const before = { ...createEmptyMineState(), ore: 10 };
    const result = buyUpgrade(before, 'pickaxe', MINE_DATA, 0);
    expect(result.purchased).toBe(false);
    expect(result.blockedBy).toBe('ore');
    expect(result.mine).toBe(before);
    expect(result.mine.ore).toBe(10);
    expect(result.mine.upgrades).toEqual({ pickaxe: 0, lamp: 0, support: 0 });
  });

  it('lampa: poziom 4 za samą rudę, a 10 opanowanych słówek dopiero na poziomie 5 (W-178)', () => {
    let mine = { ...createEmptyMineState(), ore: 4500, upgrades: upgrades({ lamp: 3 }) };
    mine = buyUpgrade(mine, 'lamp', MINE_DATA, 0).mine;
    expect(mine).toMatchObject({ ore: 3000, upgrades: { lamp: 4 } });
    expect(buyUpgrade(mine, 'lamp', MINE_DATA, 9).blockedBy).toBe('words');
    mine = buyUpgrade(mine, 'lamp', MINE_DATA, 10).mine;
    expect(mine).toMatchObject({ ore: 0, upgrades: { lamp: 5 } });
    expect(buyUpgrade(mine, 'lamp', MINE_DATA, 10).blockedBy).toBe('max');
  });

  it('kupionego nie da się stracić ani kupić po raz drugi na szczycie', () => {
    let mine = { ...createEmptyMineState(), ore: 10000 };
    mine = buyUpgrade(mine, 'support', MINE_DATA, 10).mine;
    expect(mine.upgrades.support).toBe(1);
    expect(mine.ore).toBe(9850);
    mine = buyUpgrade(mine, 'support', MINE_DATA, 10).mine;
    expect(mine.upgrades.support).toBe(2);
    expect(mine.ore).toBe(9350);
    const third = buyUpgrade(mine, 'support', MINE_DATA, 10);
    expect(third.purchased).toBe(false);
    expect(third.blockedBy).toBe('max');
    expect(third.mine.upgrades.support).toBe(2);
    expect(third.mine.ore).toBe(9350);
  });

  it('bez 10 opanowanych słówek drugi poziom podpory się nie kupi', () => {
    const mine = { ...createEmptyMineState(), ore: 1000, upgrades: upgrades({ support: 1 }) };
    const result = buyUpgrade(mine, 'support', MINE_DATA, 9);
    expect(result.purchased).toBe(false);
    expect(result.blockedBy).toBe('words');
    expect(result.mine.ore).toBe(1000);
  });

  it('canBuyAnyUpgrade mówi, czy przycisk „Warsztat” ma być zielony', () => {
    expect(canBuyAnyUpgrade(MINE_DATA, upgrades(), 0, 0)).toBe(false);
    expect(canBuyAnyUpgrade(MINE_DATA, upgrades(), 60, 0)).toBe(true);
    expect(canBuyAnyUpgrade(MINE_DATA, upgrades(), 59, 0)).toBe(false);
    expect(canBuyAnyUpgrade(MINE_DATA, upgrades(), 80, 0)).toBe(true);
  });
});

describe('zapis ulepszeń (W-111, W-42)', () => {
  it('pusty zapis i uszkodzone liczby dają zera', () => {
    expect(sanitizeUpgrades(undefined, WORKSHOP)).toEqual({
      pickaxe: 0,
      lamp: 0,
      support: 0,
    });
    expect(
      sanitizeUpgrades(
        { pickaxe: 'dwa', lamp: -3, support: 1.5 },
        WORKSHOP,
      ),
    ).toEqual({ pickaxe: 0, lamp: 0, support: 0 });
    expect(sanitizeUpgrades(null, WORKSHOP)).toEqual({ pickaxe: 0, lamp: 0, support: 0 });
    expect(sanitizeUpgrades([1, 2, 3], WORKSHOP)).toEqual({ pickaxe: 0, lamp: 0, support: 0 });
  });

  it('za duże poziomy dają najwyższy poziom', () => {
    expect(sanitizeUpgrades({ pickaxe: 99, lamp: 7, support: 100 }, WORKSHOP)).toEqual({
      pickaxe: 3,
      lamp: 5,
      support: 2,
    });
  });

  it('poprawne poziomy zostają', () => {
    expect(sanitizeUpgrades({ pickaxe: 2, lamp: 1, support: 2 }, WORKSHOP)).toEqual({
      pickaxe: 2,
      lamp: 1,
      support: 2,
    });
    expect(clampUpgradeLevel(-1, 3)).toBe(0);
    expect(clampUpgradeLevel(5, 3)).toBe(3);
  });
});

describe('rysunki warsztatu (W-111)', () => {
  it('workshopArt.json ma 16×16, znane znaki i 6 kolorów metalu', () => {
    expect(WORKSHOP_ART.width).toBe(16);
    expect(WORKSHOP_ART.height).toBe(16);
    expect(WORKSHOP_ART.materials).toHaveLength(6);
    const allowed = new Set([
      '.',
      '1',
      '2',
      ...Object.keys(WORKSHOP_ART.palette),
    ]);
    const drawings = [
      ...Object.entries(WORKSHOP_ART.art),
      ...Object.entries(WORKSHOP_ART.levelArt).flatMap(([name, levels]) =>
        Object.entries(levels).map(([level, rows]) => [`${name} ${level}`, rows] as const),
      ),
    ];
    for (const [name, rows] of drawings) {
      expect(rows, name).toHaveLength(16);
      rows.forEach((row, y) => {
        expect(row.length, `${name}[${String(y)}]`).toBe(16);
        for (const char of row) {
          expect(allowed.has(char), `${name}: znak ${char}`).toBe(true);
        }
      });
    }
    for (const material of WORKSHOP_ART.materials) {
      expect(material['1']).toMatch(/^#[0-9a-f]{6}$/i);
      expect(material['2']).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('każdy poziom lampy wygląda inaczej (W-178)', () => {
    const levels = Array.from({ length: upgradeMaxLevel(WORKSHOP, 'lamp') + 1 }, (_, level) =>
      workshopArtBuffer('lamp', level).data.join(),
    );
    expect(new Set(levels).size).toBe(6);
  });

  it('rysuje metal w kolorze kupionego poziomu, a kropki są przezroczyste', () => {
    for (let level = 0; level < WORKSHOP_ART.materials.length; level += 1) {
      const buffer = workshopArtBuffer('pickaxe', level);
      expect(buffer.width).toBe(16);
      expect(buffer.height).toBe(16);
      // Wiersz 3: "OOO1112bb2111OOO" — kolumna 3 to metal '1'.
      const expected = Number.parseInt(WORKSHOP_ART.materials[level]!['1'].slice(1), 16);
      const at1 = (3 * 16 + 3) * 4;
      expect(buffer.data[at1]).toBe((expected >> 16) & 255);
      expect(buffer.data[at1 + 1]).toBe((expected >> 8) & 255);
      expect(buffer.data[at1 + 2]).toBe(expected & 255);
      expect(buffer.alphaAt(3, 3)).toBe(255);
      expect(buffer.alphaAt(0, 0)).toBe(0);
    }
    const lamp = workshopArtBuffer('lamp', 0);
    const support = workshopArtBuffer('support', 0);
    expect(lamp.alphaAt(8, 8)).toBe(255);
    expect(support.alphaAt(2, 8)).toBe(255);
  });
});
