import { describe, expect, it } from 'vitest';
import { bottom, intersects, right, type Rect } from '../src/systems/layout';
import { layoutMenu, NO_MENU_INSETS, type MenuInsets } from '../src/systems/menuLayout';
import { createEmptyWordProgress, countWordStages } from '../src/systems/wordStages';
import type { WordProgressMap } from '../src/systems/wordStages';

const WIDTHS = [960, 1168, 1280];
const INSETS: Array<[string, MenuInsets]> = [
  ['komputer', NO_MENU_INSETS],
  ['iPhone 12–14 w poziomie', { top: 0, right: 47, bottom: 21, left: 47 }],
  ['iPhone z wyspą w poziomie', { top: 0, right: 59, bottom: 21, left: 59 }],
];

describe('layoutMenu (W-97)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      describe(`${String(width)} px, ${label}`, () => {
        const layout = layoutMenu(width, 540, insets, 2);

        it('pasek krainy i zębatka u góry, nic się nie przecina', () => {
          expect(layout.width).toBe(width);
          expect(layout.height).toBe(540);
          expect(layout.realm.height).toBeGreaterThan(0);
          expect(layout.gear.width).toBeGreaterThanOrEqual(44);
          expect(layout.gear.height).toBeGreaterThanOrEqual(44);
          expect(right(layout.gear)).toBe(layout.width - insets.right - 12);
          expect(layout.gear.y).toBe(insets.top + 12);
          expect(intersects(layout.realm, layout.gear)).toBe(false);
        });

        it('dwa pola gier min. 280×200, obok siebie, bez nachodzenia', () => {
          expect(layout.cards).toHaveLength(2);
          const [arena, mine] = layout.cards as [Rect, Rect];
          for (const card of [arena, mine]) {
            expect(card.width).toBeGreaterThanOrEqual(280);
            expect(card.height).toBeGreaterThanOrEqual(200);
          }
          expect(intersects(arena, mine)).toBe(false);
          expect(mine.x).toBeGreaterThan(right(arena));
          expect(arena.y).toBe(mine.y);
        });

        it('wszystko mieści się w ekranie i w bezpiecznym obszarze', () => {
          const elements: Rect[] = [layout.realm, layout.gear, ...layout.cards];
          for (const element of elements) {
            expect(element.x).toBeGreaterThanOrEqual(insets.left);
            expect(element.y).toBeGreaterThanOrEqual(insets.top);
            expect(right(element)).toBeLessThanOrEqual(layout.width - insets.right);
            expect(bottom(element)).toBeLessThanOrEqual(layout.height - insets.bottom);
          }
        });
      });
    }
  }

  it('dodanie trzeciej gry mieści się bez przebudowy ekranu', () => {
    const layout = layoutMenu(960, 540, NO_MENU_INSETS, 3);
    expect(layout.cards).toHaveLength(3);
    for (const card of layout.cards) {
      expect(card.width).toBeGreaterThanOrEqual(280);
      expect(card.height).toBeGreaterThanOrEqual(200);
    }
    for (let i = 0; i < layout.cards.length; i += 1) {
      for (let j = i + 1; j < layout.cards.length; j += 1) {
        expect(intersects(layout.cards[i]!, layout.cards[j]!)).toBe(false);
      }
    }
  });
});

describe('countWordStages (pasek krainy, W-96)', () => {
  it('liczy słówka w czterech stopniach, brak wpisu = nowe', () => {
    const words = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }];
    const progress: WordProgressMap = {
      a: { ...createEmptyWordProgress(), stage: 'known' },
      b: { ...createEmptyWordProgress(), stage: 'consolidated' },
      c: { ...createEmptyWordProgress(), stage: 'mastered' },
    };
    expect(countWordStages(progress, words)).toEqual({
      new: 2,
      known: 1,
      consolidated: 1,
      mastered: 1,
      total: 5,
    });
  });
});
