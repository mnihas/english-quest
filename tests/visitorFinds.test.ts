import { describe, expect, it } from 'vitest';
import { hasFindArt, paintFind } from '../src/systems/findArt';
import { ALL_FINDS, FINDS_DATA, chapterFinds, parseFinds } from '../src/systems/findsData';
import { CHAPTERS } from '../src/systems/chapters';
import { chapterWords } from '../src/systems/gameData';
import { createRng } from '../src/systems/rng';
import { createEmptySave, type SaveData } from '../src/systems/save';
import { createEmptyVisitorSave, sanitizeVisitorSave } from '../src/systems/visitor';
import {
  countFinds,
  digForVisitor,
  findGoal,
  nextFindChapter,
  wordsToFind,
} from '../src/systems/visitorFinds';

const rng = createRng(3);
const NEEDED = 2;

/** Gracz z podanymi zgubami i liczbą utrwalonych słówek zestawu. */
function player(chapter: number, finds: number, words = 0, dug = 0): SaveData {
  const save = createEmptySave();
  const firm = chapterWords(chapter).slice(0, words);
  return {
    ...save,
    words: Object.fromEntries(
      firm.map((word) => [
        word.id,
        {
          streak: 2,
          lastWrong: false,
          stage: 'consolidated' as const,
          stageDate: '2026-12-20',
          games: ['mine' as const],
          wrongDate: null,
        },
      ]),
    ),
    visitor: {
      ...save.visitor,
      dug,
      finds: chapterFinds(chapter)
        .slice(0, finds)
        .map((find) => find.id),
    },
  };
}

describe('finds.json (W-196)', () => {
  it('każdy zestaw ma 7 zgub z rysunkiem, nazwą i opisem w obu językach', () => {
    for (const chapter of CHAPTERS) expect(chapterFinds(chapter)).toHaveLength(7);
    for (const find of ALL_FINDS) {
      expect(hasFindArt(find.art), find.id).toBe(true);
      for (const value of [find.pl, find.en, find.aboutPl, find.aboutEn]) {
        expect(value.trim()).not.toBe('');
        // Opis mieści się w jednej linii paska na dole ekranu.
        expect(value.length).toBeLessThanOrEqual(75);
      }
    }
  });

  it('rysunki różnią się od siebie', () => {
    expect(new Set(ALL_FINDS.map((find) => paintFind(find).data.join())).size).toBe(ALL_FINDS.length);
  });

  it('złe dane kończą się błędem przy starcie', () => {
    const [first, ...rest] = FINDS_DATA.sets;
    expect(() => parseFinds({ ...FINDS_DATA, wordsPercent: [0, 0, 30, 20, 30, 45, 60] })).toThrow();
    expect(() => parseFinds({ ...FINDS_DATA, wordsPercent: [5, 5, 10, 20, 30, 45, 60] })).toThrow();
    expect(() => parseFinds({ ...FINDS_DATA, sets: rest })).toThrow();
    expect(() =>
      parseFinds({ ...FINDS_DATA, sets: [{ ...first!, finds: rest[0]!.finds }, ...rest] }),
    ).toThrow();
  });
});

describe('odkopywanie zgub (W-196)', () => {
  it('pierwsze dwie czekają tylko na młot, a nadmiar siły przechodzi na następną', () => {
    const [first, second] = chapterFinds(6);
    const empty = player(6, 0);
    expect(digForVisitor(empty, 6, 1, NEEDED, rng)).toMatchObject({ found: null, visitor: { dug: 1 } });
    const dig = digForVisitor(player(6, 0, 0, 1), 6, 2, NEEDED, rng);
    expect(dig).toMatchObject({ found: first, again: false, visitor: { dug: 1, finds: [first!.id] } });
    expect(findGoal({ ...empty, visitor: dig.visitor }, 6)).toEqual({ find: second, words: 0 });
  });

  it('dalsze zguby wymagają utrwalonych słówek tego zestawu', () => {
    const { find, words } = findGoal(player(6, 2), 6);
    expect(words).toBe(Math.ceil((chapterWords(6).length * FINDS_DATA.wordsPercent[2]!) / 100));
    expect(wordsToFind(player(6, 2, words - 1).words, 6, find!)).toBe(1);
    // Słówka z innego zestawu nie pomagają.
    expect(wordsToFind(player(3, 0, 40).words, 6, find!)).toBe(words);

    const locked = digForVisitor(player(6, 2), 6, 2, NEEDED, rng);
    expect(locked.again).toBe(true);
    expect(chapterFinds(6).slice(0, 2)).toContain(locked.found);
    expect(locked.visitor).toEqual(player(6, 2).visitor);
    expect(digForVisitor(player(6, 2, words), 6, 2, NEEDED, rng).found).toBe(find);
  });

  it('pudło niczego nie zmienia, także gdy nowej zguby nie ma', () => {
    const save = player(6, 7, 0, 1);
    expect(digForVisitor(save, 6, 0, NEEDED, rng)).toEqual({
      visitor: save.visitor,
      found: null,
      again: false,
    });
  });

  it('po komplecie prowadzi do następnego zestawu, w którym coś leży', () => {
    const { visitor } = player(6, 7);
    expect(countFinds(visitor, 6)).toEqual({ n: 7, all: 7 });
    expect(nextFindChapter(visitor, 6)).toBe(7);
    expect(nextFindChapter(visitor, 8)).toBe(0);
    const without3 = ALL_FINDS.filter((find) => !chapterFinds(3).includes(find)).map((find) => find.id);
    expect(nextFindChapter({ ...visitor, finds: without3 }, 6)).toBe(3);
    const all = { ...visitor, finds: ALL_FINDS.map((find) => find.id) };
    expect(nextFindChapter(all, 6)).toBeNull();
  });

  it('stary zapis nie ma zgub, a złe wartości są pomijane', () => {
    expect(sanitizeVisitorSave({ meetings: 2 })).toMatchObject({ finds: [], dug: 0 });
    expect(sanitizeVisitorSave({ finds: ['key', 'x', 'key', 'sock'], dug: -4 })).toMatchObject({
      finds: ['sock', 'key'],
      dug: 0,
    });
    expect(createEmptyVisitorSave().finds).toEqual([]);
  });
});
