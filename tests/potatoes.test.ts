import { describe, expect, it } from 'vitest';
import {
  POTATO_CARDS,
  POTATO_DATA,
  SECRET_POTATO,
  cardKind,
  countCards,
  earnedCards,
  findPotato,
  potatoVoiceFile,
} from '../src/systems/potatoes';
import { layoutPotatoes } from '../src/systems/potatoesLayout';
import { SUPPORTED_LANGS } from '../src/systems/i18n';
import { NO_SAFE_INSETS, bottom, intersects, right } from '../src/systems/layout';
import { LESSONS, createEmptySchoolSave, finishLesson, type SchoolSave } from '../src/systems/school';
import { VISITOR_DATA } from '../src/systems/visitor';

/** Wszystkie lekcje bez pomyłki w podane dni. */
function finishAll(days: readonly string[], ids = LESSONS.map((lesson) => lesson.id)): SchoolSave {
  return days.reduce(
    (save, day) => ids.reduce((next, id) => finishLesson(next, id, true, day), save),
    createEmptySchoolSave(),
  );
}

describe('magiczne ziemniaki (W-202–W-205)', () => {
  it('każda lekcja ma swojego ziemniaka, w kolejności lekcji, z tekstami w każdym języku', () => {
    expect(POTATO_DATA.potatoes.map((potato) => potato.id)).toEqual(LESSONS.map((lesson) => lesson.id));
    expect(new Set(POTATO_CARDS.map((card) => card.name.pl)).size).toBe(POTATO_CARDS.length);
    for (const { id } of LESSONS) {
      const potato = findPotato(id);
      for (const lang of SUPPORTED_LANGS) {
        expect(potato.name[lang]?.trim(), id).toBeTruthy();
        expect(potato.hello[lang].trim(), id).not.toBe('');
        // Dłuższe powitanie nie zmieści się w dymku.
        expect(potato.hello[lang].length, id).toBeLessThanOrEqual(130);
        expect(potato.card[lang].trim(), id).not.toBe('');
      }
    }
    // Pole albumu na ekranie 960 px mieści 16 znaków najmniejszej czcionki.
    for (const { name, short } of POTATO_CARDS) {
      for (const lang of SUPPORTED_LANGS) expect((short ?? name)[lang]!.length).toBeLessThanOrEqual(16);
    }
    expect(VISITOR_DATA.lines.potato).toHaveLength(POTATO_DATA.replies.length);
  });

  it('kartka jest za lekcję bez pomyłki, a złota za powtórkę innego dnia', () => {
    const empty = createEmptySchoolSave();
    const mistake = finishLesson(empty, 'can', false, '2026-12-28');
    expect(cardKind(mistake, 'can')).toBe('none');
    expect(earnedCards(empty, mistake)).toEqual([]);
    const clean = finishLesson(mistake, 'can', true, '2026-12-28');
    expect(earnedCards(mistake, clean)).toEqual([{ id: 'can', gold: false }]);
    expect(earnedCards(clean, finishLesson(clean, 'can', true, '2026-12-28'))).toEqual([]);
    const gold = finishLesson(clean, 'can', true, '2026-12-29');
    expect(earnedCards(clean, gold)).toEqual([{ id: 'can', gold: true }]);
    expect(countCards(gold)).toEqual({ n: 1, all: 17, gold: 1 });
  });

  it('tajna kartka przychodzi z ostatnią zwykłą, a złota z ostatnią złotą', () => {
    const ids = LESSONS.map((lesson) => lesson.id);
    const last = ids.at(-1)!;
    const almost = finishAll(['2026-12-28'], ids.slice(0, -1));
    expect(cardKind(almost, SECRET_POTATO)).toBe('none');
    const all = finishLesson(almost, last, true, '2026-12-28');
    expect(earnedCards(almost, all).map((card) => card.id)).toEqual([last, SECRET_POTATO]);
    expect(cardKind(finishAll(['2026-12-28', '2026-12-29']), SECRET_POTATO)).toBe('gold');
  });

  it('nagrania mają stałe nazwy', () => {
    expect(potatoVoiceFile('can', 'en')).toBe('potato/can-1.mp3');
    expect(potatoVoiceFile('won', 'pl', 2)).toBe('potato/won-pl-3.mp3');
  });

  it('album mieści się na ekranie i nic na siebie nie nachodzi', () => {
    const insets = [NO_SAFE_INSETS, { top: 0, right: 59, bottom: 21, left: 59 }];
    for (const width of [960, 1168, 1280]) {
      for (const inset of insets) {
        const l = layoutPotatoes(width, 540, inset);
        expect(l.tiles.length).toBeGreaterThan(POTATO_CARDS.length);
        const all = [l.back, l.title, l.count, ...l.tiles, l.detail];
        all.forEach((area, index) => {
          expect(area.x).toBeGreaterThanOrEqual(inset.left);
          expect(right(area)).toBeLessThanOrEqual(width - inset.right);
          expect(bottom(area)).toBeLessThanOrEqual(540 - inset.bottom);
          for (const other of all.slice(index + 1)) expect(intersects(area, other)).toBe(false);
        });
        // Ziemniak w skali 2 ma 88 px i musi zmieścić się nad nazwą.
        expect(l.tiles[0]!.height).toBeGreaterThanOrEqual(88 + 26 + 3);
      }
    }
  });
});
