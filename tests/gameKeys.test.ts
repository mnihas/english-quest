import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/systems/chapters';
import { GAMES } from '../src/systems/gameData';
import {
  addKeyBonuses,
  chapterLessons,
  gameLock,
  nextSentenceLesson,
  openedGames,
  payKeyBonus,
  sanitizeKeyBonuses,
} from '../src/systems/gameKeys';
import { SAVE_KEY, SAVE_VERSION, createEmptySave, loadSave } from '../src/systems/save';
import { createEmptySchoolSave, finishLesson, type SchoolSave } from '../src/systems/school';

const EMPTY = createEmptySchoolSave();
const learn = (school: SchoolSave, id: string): SchoolSave =>
  finishLesson(school, id, false, '2026-12-26');
const lockedIds = (school: SchoolSave, chapter: number): string[] =>
  GAMES.filter((game) => gameLock(game, school, chapter) !== null).map((game) => game.id);

describe('klucze do mini gier (W-184)', () => {
  it('na początku otwarte są tylko arena i Szkoła, w każdym zestawie', () => {
    for (const chapter of CHAPTERS) {
      expect(chapterLessons(chapter).length, String(chapter)).toBeGreaterThan(0);
      expect(lockedIds(EMPTY, chapter)).toEqual(['forge', 'bazaar', 'mine', 'harbour']);
    }
  });

  it('pierwsza lekcja otwiera kopalnię i przystań, komplet kuźnię i bazar', () => {
    // Zestaw 3 ma dwie lekcje; działa też, gdy gracz zacznie od drugiej.
    const one = learn(EMPTY, 'possession');
    expect(openedGames(EMPTY, one, 3)).toEqual(['mine', 'harbour']);
    expect(lockedIds(one, 3)).toEqual(['forge', 'bazaar']);
    const forge = GAMES.find((game) => game.id === 'forge')!;
    expect(gameLock(forge, one, 3)).toMatchObject({ lesson: { id: 'demonstratives' }, n: 1, total: 2 });
    const both = learn(one, 'demonstratives');
    expect(openedGames(one, both, 3)).toEqual(['forge', 'bazaar']);
    expect(lockedIds(both, 3)).toEqual([]);
    expect(openedGames(both, learn(both, 'demonstratives'), 3)).toEqual([]);
  });

  it('w zestawie z jedną lekcją otwiera ona wszystko, a inne zestawy zostają zamknięte', () => {
    const school = learn(EMPTY, 'haveGot');
    expect(lockedIds(school, 4)).toEqual([]);
    expect(lockedIds(school, 5)).toHaveLength(4);
  });
});

describe('dopisek o nowych zdaniach (W-189)', () => {
  const next = (gameId: string, school: SchoolSave, chapter: number): string | null =>
    nextSentenceLesson(gameId, school, chapter)?.id ?? null;

  it('podaje brakującą lekcję zestawu i znika po jej ukończeniu', () => {
    const one = learn(EMPTY, 'possession');
    for (const id of ['mine', 'harbour']) {
      expect(next(id, one, 3)).toBe('demonstratives');
      expect(next(id, learn(one, 'demonstratives'), 3)).toBeNull();
    }
    expect(next('arena', one, 3)).toBeNull();
    expect(next('bazaar', one, 3)).toBeNull();
  });

  it('pomija lekcję, która nie dodaje żadnych zdań', () => {
    const school = learn(EMPTY, 'continuous');
    expect(chapterLessons(8).map((lesson) => lesson.id)).toContain('nowUsually');
    expect(next('mine', school, 8)).toBeNull();
    expect(next('harbour', school, 8)).toBeNull();
  });
});

describe('premia za pierwszą grę (W-185)', () => {
  const save = { ...createEmptySave(), coins: 10, keyBonuses: addKeyBonuses([], 4, ['mine', 'bazaar']) };

  it('podwaja zarobek raz, tylko w tej grze i w tym zestawie', () => {
    const paid = payKeyBonus(save, 4, 'bazaar', 'coins', 30);
    expect(paid.amount).toBe(30);
    expect(paid.save.coins).toBe(40);
    expect(paid.save.keyBonuses).toEqual(['4:mine']);
    expect(payKeyBonus(paid.save, 4, 'bazaar', 'coins', 30).amount).toBe(0);
    expect(payKeyBonus(save, 3, 'mine', 'ore', 30)).toEqual({ save, amount: 0 });
    expect(payKeyBonus(save, 4, 'mine', 'ore', 7).save.mine.ore).toBe(save.mine.ore + 7);
  });

  it('gra bez zarobku nie zużywa premii', () => {
    expect(payKeyBonus(save, 4, 'mine', 'ore', 0)).toEqual({ save, amount: 0 });
  });

  it('stary zapis nie ma premii, a jego gwiazdki od razu są kluczami', () => {
    const stored = {
      version: SAVE_VERSION,
      demonstrativesSeen: true,
      mine: { ore: 7 },
      school: { lessons: { haveGot: { stars: 1, cleanDate: null } }, misses: {} },
    };
    const old = loadSave({ getItem: (key) => (key === SAVE_KEY ? JSON.stringify(stored) : null), setItem: () => undefined });
    expect(old.mine.ore).toBe(7);
    expect(old.keyBonuses).toEqual([]);
    expect(lockedIds(old.school, 4)).toEqual([]);
    expect(sanitizeKeyBonuses(['3:mine', '3:mine', '3:arena', '99:mine', 5])).toEqual(['3:mine']);
  });
});
