/**
 * Zguby Czekusia (W-196): rzeczy, które pogubił w kopalni, po 7 w każdym zestawie.
 * Dobre uderzenia w złotą żyłę odkopują je po kolei, ale na dalsze trzeba utrwalić
 * część słówek zestawu. Czysty TypeScript bez Phasera.
 */

import { CHAPTERS } from './chapters';
import { FINDS_DATA, chapterFinds, type VisitorFind } from './findsData';
import { chapterWords } from './gameData';
import { DEFAULT_LANG } from './i18n';
import type { Rng } from './rng';
import type { SaveData } from './save';
import { getUiLang } from './settings';
import type { VisitorSave } from './visitor';
import { countWordStages } from './wordStages';

type FindsInput = Pick<SaveData, 'visitor' | 'words'>;

export function countFinds(visitor: VisitorSave, chapter: number): { n: number; all: number } {
  const finds = chapterFinds(chapter);
  return { n: finds.filter((find) => visitor.finds.includes(find.id)).length, all: finds.length };
}

/** Ile słówek zestawu trzeba jeszcze utrwalić, żeby dało się odkopać tę zgubę. */
export function wordsToFind(words: SaveData['words'], chapter: number, find: VisitorFind): number {
  const counts = countWordStages(words, chapterWords(chapter));
  const percent = FINDS_DATA.wordsPercent[chapterFinds(chapter).indexOf(find)] ?? 0;
  const needed = Math.ceil((counts.total * percent) / 100);
  return Math.max(0, needed - counts.consolidated - counts.mastered);
}

export interface FindGoal {
  /** Następna zguba w zestawie; null = wszystkie znalezione. */
  readonly find: VisitorFind | null;
  /** Słówka, które trzeba najpierw utrwalić; 0 = można kopać. */
  readonly words: number;
}

export function findGoal(save: FindsInput, chapter: number): FindGoal {
  const find = chapterFinds(chapter).find((item) => !save.visitor.finds.includes(item.id)) ?? null;
  return { find, words: find === null ? 0 : wordsToFind(save.words, chapter, find) };
}

/** Następny zestaw, w którym coś jeszcze leży, po ostatnim od początku; null = nigdzie. */
export function nextFindChapter(visitor: VisitorSave, chapter: number): number | null {
  const order = [...CHAPTERS.slice(chapter + 1), ...CHAPTERS.slice(0, chapter)];
  return (
    order.find((item) => {
      const { n, all } = countFinds(visitor, item);
      return n < all;
    }) ?? null
  );
}

export interface VisitorDig {
  readonly visitor: VisitorSave;
  /** Rzecz odkopana tym uderzeniem; null = trzeba kopać dalej. */
  readonly found: VisitorFind | null;
  /** Nowej zguby nie da się teraz odkopać, więc Czekuś zgubił starą jeszcze raz. */
  readonly again: boolean;
}

/** Dodaje siłę uderzenia; nadmiar przechodzi na następną zgubę. */
export function digForVisitor(
  save: FindsInput,
  chapter: number,
  power: number,
  needed: number,
  rng: Rng,
): VisitorDig {
  const { visitor } = save;
  if (power <= 0) return { visitor, found: null, again: false };
  const { find, words } = findGoal(save, chapter);
  if (find === null || words > 0) {
    const owned = chapterFinds(chapter).filter((item) => visitor.finds.includes(item.id));
    return { visitor, found: owned.length === 0 ? null : rng.pick(owned), again: owned.length > 0 };
  }
  const dug = visitor.dug + power;
  if (dug < needed) return { visitor: { ...visitor, dug }, found: null, again: false };
  return {
    visitor: { ...visitor, finds: [...visitor.finds, find.id], dug: dug - needed },
    found: find,
    again: false,
  };
}

/** Nazwa na polu zdobyczy. */
export function findName(find: VisitorFind): string {
  return getUiLang() === DEFAULT_LANG ? find.pl : find.en;
}

export function findAbout(find: VisitorFind): string {
  return getUiLang() === DEFAULT_LANG ? find.aboutPl : find.aboutEn;
}

/** Po polsku nazwa jest też po angielsku, żeby przy okazji zapamiętać słowo. */
export function findFullName(find: VisitorFind): string {
  return getUiLang() === DEFAULT_LANG ? `${find.pl} = ${find.en}` : find.en;
}
