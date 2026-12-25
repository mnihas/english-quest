import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_GROUPS,
  FORGED_DECK_CARDS,
  achievementProgress,
  awardAchievements,
  countAchievements,
  parseAchievements,
  sanitizeAchievements,
  withAchievementFlag,
} from '../src/systems/achievements';
import { ACHIEVEMENTS_PER_ROW, layoutAchievements } from '../src/systems/achievementsLayout';
import { CHAPTERS } from '../src/systems/chapters';
import type { CardQuality } from '../src/systems/forgeAlbum';
import {
  ALL_WORDS,
  FORGE_DATA,
  MINE_DATA,
  STARTING_DECK,
  chapterWords,
} from '../src/systems/gameData';
import { createEmptySave, loadSave, writeSave, type SaveData } from '../src/systems/save';
import { hasText } from '../src/systems/texts';
import { createEmptyWordProgress, type WordProgressMap } from '../src/systems/wordStages';
import { UPGRADE_IDS, upgradeMaxLevel } from '../src/systems/workshop';

const TODAY = '2026-12-24';
const get = (id: string) => ACHIEVEMENTS.find((item) => item.id === id)!;
const has = (save: SaveData, id: string) => achievementProgress(save, get(id)).earned;

function withMine(levels: Record<string, number>): SaveData {
  const save = createEmptySave();
  const chapters = Object.fromEntries(
    Object.entries(levels).map(([chapter, deepestLevel]) => [
      chapter,
      { deepestLevel, stops: [], bestMedal: 'none' as const },
    ]),
  );
  return { ...save, mine: { ...save.mine, chapters } };
}

function withWords(ids: string[], stage: 'known' | 'mastered'): SaveData {
  const words: WordProgressMap = Object.fromEntries(
    ids.map((id) => [id, { ...createEmptyWordProgress(), stage }]),
  );
  return { ...createEmptySave(), words };
}

function withCards(quality: CardQuality): SaveData {
  const save = createEmptySave();
  const ids = Object.values(FORGE_DATA.albumOrder).flat();
  const cards = Object.fromEntries(ids.map((id) => [id, quality]));
  return { ...save, forge: { ...save.forge, quality: cards } };
}

describe('lista osiągnięć (W-135)', () => {
  it('ma po 6 osiągnięć w każdej grupie, z nazwą i opisem', () => {
    for (const group of ACHIEVEMENT_GROUPS) {
      expect(ACHIEVEMENTS.filter((item) => item.group === group)).toHaveLength(ACHIEVEMENTS_PER_ROW);
    }
    for (const { id, reward } of ACHIEVEMENTS) {
      expect(hasText(`achievements.${id}.name`), id).toBe(true);
      expect(hasText(`achievements.${id}.goal`), id).toBe(true);
      expect([10, 25, 50]).toContain(reward);
    }
  });

  it('cele zgadzają się z danymi gry, więc każde da się zdobyć', () => {
    const levels = UPGRADE_IDS.map((id) => upgradeMaxLevel(MINE_DATA.workshop, id));
    expect(get('workshop').target).toBe(levels.reduce((a, b) => a + b, 0));
    const cards = Object.values(FORGE_DATA.albumOrder).flat().length;
    expect(get('album').target).toBe(cards);
    expect(get('goldAlbum').target).toBe(cards);
    expect(get('words150').target).toBeLessThanOrEqual(ALL_WORDS.length);
    expect(get('explorer').target).toBeLessThanOrEqual(CHAPTERS.length);
    expect(new Set(STARTING_DECK).size).toBeGreaterThanOrEqual(FORGED_DECK_CARDS);
  });

  it('odrzuca zły wpis', () => {
    const good = ACHIEVEMENTS[0]!;
    expect(() => parseAchievements({ achievements: [good, good] })).toThrow();
    expect(() => parseAchievements({ achievements: [{ ...good, goal: 'nic' }] })).toThrow();
    expect(() => parseAchievements({ achievements: [{ ...good, reward: 0 }] })).toThrow();
  });
});

describe('postęp osiągnięć', () => {
  it('nowy gracz nie ma żadnego', () => {
    expect(countAchievements(createEmptySave())).toEqual({ n: 0, all: 24 });
  });

  it('arena: wygrana i najdłuższa seria', () => {
    const save = { ...createEmptySave(), records: { longestCombo: 15, fastestRunMs: 9 } };
    expect(['winner', 'streak5', 'streak15'].every((id) => has(save, id))).toBe(true);
    expect(achievementProgress(save, get('streak30'))).toEqual({ n: 15, all: 30, earned: false });
  });

  it('kopalnia: najgłębszy poziom z dowolnego zestawu i trzy zestawy', () => {
    const save = withMine({ '1': 5, '3': 12 });
    expect(has(save, 'level10')).toBe(true);
    expect(achievementProgress(save, get('level20')).n).toBe(12);
    expect(achievementProgress(save, get('explorer')).n).toBe(2);
    expect(has(withMine({ '1': 5, '3': 12, '4': 6 }), 'explorer')).toBe(true);
  });

  it('kuźnia: karty startowe się nie liczą do „Kowala”', () => {
    const save = createEmptySave();
    expect(has(save, 'smith')).toBe(false);
    const quality = { ...save.forge.quality, kowadlo: 1 as const };
    expect(has({ ...save, forge: { ...save.forge, quality } }, 'smith')).toBe(true);
    expect(has(withCards(1), 'album')).toBe(true);
    expect(has(withCards(2), 'silver')).toBe(true);
    expect(has(withCards(2), 'gold')).toBe(false);
    expect(has(withCards(3), 'goldAlbum')).toBe(true);
  });

  it('nauka: poznane i opanowane słówka oraz cały zestaw', () => {
    const ids = ALL_WORDS.slice(0, 25).map((word) => word.id);
    expect(has(withWords(ids, 'known'), 'warmUp')).toBe(true);
    expect(has(withWords(ids, 'known'), 'words10')).toBe(false);
    expect(has(withWords(ids, 'mastered'), 'words10')).toBe(true);
    const set = chapterWords(6).map((word) => word.id);
    const almost = achievementProgress(withWords(set.slice(1), 'mastered'), get('setMaster'));
    expect(almost).toEqual({ n: set.length - 1, all: set.length, earned: false });
    expect(has(withWords(set, 'mastered'), 'setMaster')).toBe(true);
  });

  it('dni nauki nie muszą być z rzędu, pusty dzień się nie liczy', () => {
    const days = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`2026-12-${String(i * 2 + 1).padStart(2, '0')}`, 1]),
    );
    expect(has({ ...createEmptySave(), days }, 'days10')).toBe(true);
    expect(has({ ...createEmptySave(), days: { ...days, '2026-12-01': 0 } }, 'days10')).toBe(false);
  });

  it('znaczniki: bez straty serca, kuta talia, kucie bez ostygnięcia', () => {
    const save = createEmptySave();
    expect(has(withAchievementFlag(save, 'cleanWin'), 'unharmed')).toBe(true);
    expect(has(withAchievementFlag(save, 'forgedWin'), 'forgedDeck')).toBe(true);
    expect(has(withAchievementFlag(save, 'allHot'), 'hotWork')).toBe(true);
  });
});

describe('nagroda i zapis', () => {
  it('daje rudę tylko raz', () => {
    const start = withMine({ '3': 10 });
    const first = awardAchievements(start, TODAY);
    expect(first.earned.map((item) => item.id)).toEqual(['level5', 'level10']);
    expect(first.ore).toBe(35);
    expect(first.save.mine.ore).toBe(start.mine.ore + 35);
    const second = awardAchievements(first.save, TODAY);
    expect(second).toEqual({ save: first.save, earned: [], ore: 0 });
  });

  it('zdobyte zostaje, choć słówka spadły o stopień', () => {
    const ids = ALL_WORDS.slice(0, 10).map((word) => word.id);
    const { save } = awardAchievements(withWords(ids, 'mastered'), TODAY);
    expect(achievementProgress({ ...save, words: {} }, get('words10'))).toEqual({
      n: 10,
      all: 10,
      earned: true,
    });
  });

  it('przechodzi przez zapis, a uszkodzone pola są pomijane', () => {
    let stored: string | null = null;
    const storage = {
      getItem: () => stored,
      setItem: (_: string, value: string) => {
        stored = value;
      },
    };
    const { save } = awardAchievements(withAchievementFlag(withMine({ '3': 5 }), 'allHot'), TODAY);
    writeSave(save, storage);
    expect(loadSave(storage).achievements).toEqual(save.achievements);
    expect(sanitizeAchievements(undefined)).toEqual({ earned: {}, flags: {} });
    expect(
      sanitizeAchievements({
        earned: { level5: 'wczoraj', nieznane: TODAY, winner: TODAY },
        flags: { cleanWin: 1, allHot: true },
      }),
    ).toEqual({ earned: { winner: TODAY }, flags: { allHot: true } });
  });
});

describe('układ ekranu osiągnięć (UI.md 5.9)', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  it.each([
    [960, 540, none],
    [1168, 540, { top: 0, right: 47, bottom: 21, left: 47 }],
    [960, 720, { top: 24, right: 0, bottom: 20, left: 0 }],
    [1280, 540, none],
  ])('%i×%i: kafelki są duże i nic na siebie nie nachodzi', (width, height, insets) => {
    const l = layoutAchievements(width, height, insets);
    const rows = l.tiles;
    expect(l.back.y + l.back.height).toBeLessThanOrEqual(rows[0]![0]!.y);
    rows.forEach((row, index) => {
      const next = rows[index + 1]?.[0]?.y ?? l.detail.y;
      expect(row[0]!.y + row[0]!.height).toBeLessThan(next);
      row.forEach((tile, column) => {
        expect(tile.width).toBeGreaterThanOrEqual(120);
        expect(tile.height).toBeGreaterThanOrEqual(86);
        if (column > 0) {
          expect(tile.x).toBeGreaterThan(row[column - 1]!.x + row[column - 1]!.width);
        }
      });
      expect(row[5]!.x + row[5]!.width).toBeLessThanOrEqual(width - insets.right);
    });
    expect(l.labels[0]!.x).toBeGreaterThanOrEqual(insets.left);
    expect(l.detail.y + l.detail.height).toBeLessThanOrEqual(height - insets.bottom);
  });
});
