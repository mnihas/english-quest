import { describe, expect, it } from 'vitest';
import {
  bottom,
  intersects,
  right,
  type Rect,
  type SafeAreaInsets,
  NO_SAFE_INSETS,
} from '../src/systems/layout';
import {
  layoutMenu,
  scrollToCard,
  snapScroll,
  VERSION_BOTTOM_GAP,
  VERSION_HEIGHT,
} from '../src/systems/menuLayout';
import { createEmptyWordProgress, countWordStages } from '../src/systems/wordStages';
import type { WordProgressMap } from '../src/systems/wordStages';

const WIDTHS = [960, 1168, 1280];
const INSETS: Array<[string, SafeAreaInsets]> = [
  ['komputer', NO_SAFE_INSETS],
  ['iPhone 12–14 w poziomie', { top: 0, right: 47, bottom: 21, left: 47 }],
  ['iPhone z wyspą w poziomie', { top: 0, right: 59, bottom: 21, left: 59 }],
];

describe('layoutMenu (W-109)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      describe(`${String(width)} px, ${label}`, () => {
        const layout = layoutMenu(width, 540, insets, 2);
        const [arena, mine] = layout.cards as [Rect, Rect];

        it('pasek górny z tytułem, napisem i paskiem krainy oraz zębatka', () => {
          expect(layout.width).toBe(width);
          expect(layout.height).toBe(540);
          expect(layout.topBar.x).toBe(insets.left + 12);
          expect(layout.topBar.y).toBe(insets.top + 8);
          expect(layout.topBar.height).toBe(72);
          expect(layout.gear.width).toBeGreaterThanOrEqual(44);
          expect(layout.gear.height).toBeGreaterThanOrEqual(44);
          expect(right(layout.gear)).toBe(layout.width - insets.right - 12);
          expect(layout.gear.y).toBe(insets.top + 12);
          expect(intersects(layout.topBar, layout.gear)).toBe(false);
          // Pasek kończy się 12 px przed przyciskiem rozdziału (W-116).
          expect(right(layout.topBar)).toBe(layout.chapter.x - 12);

          expect(layout.chapter.width).toBe(150);
          expect(layout.chapter.height).toBe(56);
          expect(right(layout.chapter)).toBe(layout.progress.x - 12);

          expect(layout.progress.width).toBe(150);
          expect(layout.progress.height).toBe(56);
          expect(layout.progress.y).toBe(insets.top + 12);
          expect(right(layout.progress)).toBe(layout.gear.x - 12);
          expect(intersects(layout.progress, layout.gear)).toBe(false);

          // „WordHill” (8 znaków) i „Opanowane 52 z 52” mieszczą się obok siebie.
          expect([16, 24]).toContain(layout.titleSize);
          expect(layout.title.width).toBeGreaterThanOrEqual(8 * layout.titleSize + 6);
          expect(layout.mastered.width).toBeGreaterThanOrEqual(17 * 24 * 0.4 + 4);

          expect(layout.title.x).toBe(layout.topBar.x + 14);
          expect(layout.title.y).toBe(layout.topBar.y + 10);
          expect(right(layout.mastered)).toBe(right(layout.topBar) - 14);
          expect(layout.mastered.y).toBe(layout.topBar.y + 10);
          expect(intersects(layout.title, layout.mastered)).toBe(false);

          expect(layout.realm.x).toBe(layout.topBar.x + 14);
          expect(layout.realm.width).toBe(layout.topBar.width - 28);
          expect(layout.realm.height).toBe(18);
          expect(bottom(layout.realm)).toBe(bottom(layout.topBar) - 10);
          for (const element of [layout.title, layout.mastered, layout.realm]) {
            expect(element.x).toBeGreaterThanOrEqual(layout.topBar.x);
            expect(right(element)).toBeLessThanOrEqual(right(layout.topBar));
            expect(element.y).toBeGreaterThanOrEqual(layout.topBar.y);
            expect(bottom(element)).toBeLessThanOrEqual(bottom(layout.topBar));
          }
          for (const [a, b] of [
            [layout.title, layout.realm],
            [layout.mastered, layout.realm],
          ] as Array<[Rect, Rect]>) {
            expect(intersects(a, b)).toBe(false);
          }
        });

        it('wersja i build na środku na dole, 4 px nad dolnym marginesem', () => {
          expect(layout.version.height).toBe(VERSION_HEIGHT);
          expect(bottom(layout.version)).toBe(
            layout.height - insets.bottom - VERSION_BOTTOM_GAP,
          );
          expect(layout.version.x).toBe(insets.left + 12);
          expect(right(layout.version)).toBe(layout.width - insets.right - 12);
          expect(layout.version.x + layout.version.width / 2).toBe(layout.width / 2);
          expect(intersects(layout.version, layout.topBar)).toBe(false);
          expect(intersects(layout.version, layout.gear)).toBe(false);
        });

        it('pola gier min. 280×200, obok siebie, nad wersją i bez nachodzenia', () => {
          expect(layout.cards).toHaveLength(2);
          for (const card of [arena, mine]) {
            expect(card.width).toBeGreaterThanOrEqual(280);
            expect(card.height).toBeGreaterThanOrEqual(200);
            expect(bottom(card)).toBeLessThanOrEqual(layout.version.y - 4);
          }
          expect(intersects(arena, mine)).toBe(false);
          expect(mine.x).toBeGreaterThan(right(arena));
          expect(arena.y).toBe(mine.y);
          for (const other of [
            layout.topBar,
            layout.realm,
            layout.chapter,
            layout.progress,
            layout.gear,
            layout.version,
          ]) {
            expect(intersects(arena, other)).toBe(false);
            expect(intersects(mine, other)).toBe(false);
          }
        });

        it('wszystko mieści się w ekranie i w bezpiecznym obszarze', () => {
          const elements: Rect[] = [
            layout.topBar,
            layout.title,
            layout.mastered,
            layout.realm,
            layout.chapter,
            layout.progress,
            layout.gear,
            layout.version,
            ...layout.cards,
          ];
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

  it('w 960×540 bez marginesów pasek ma 544 px, a wersja stoi 4 px nad dołem', () => {
    const layout = layoutMenu(960, 540, NO_SAFE_INSETS, 2);
    expect(layout.topBar).toEqual({ x: 12, y: 8, width: 544, height: 72 });
    expect(layout.titleSize).toBe(24);
    expect(layout.chapter).toEqual({ x: 568, y: 12, width: 150, height: 56 });
    expect(layout.progress).toEqual({ x: 730, y: 12, width: 150, height: 56 });
    expect(layout.gear).toEqual({ x: 892, y: 12, width: 56, height: 56 });
    expect(layout.title.y).toBe(18);
    expect(layout.realm.y).toBe(52);
    expect(layout.version.y).toBe(540 - 4 - 26);
  });

  it('dodanie trzeciej gry mieści się bez przebudowy ekranu', () => {
    const layout = layoutMenu(960, 540, NO_SAFE_INSETS, 3);
    expect(layout.cards).toHaveLength(3);
    for (const card of layout.cards) {
      expect(card.width).toBeGreaterThanOrEqual(280);
      expect(card.height).toBeGreaterThanOrEqual(200);
      expect(bottom(card)).toBeLessThanOrEqual(layout.version.y - 4);
    }
    for (let i = 0; i < layout.cards.length; i += 1) {
      for (let j = i + 1; j < layout.cards.length; j += 1) {
        expect(intersects(layout.cards[i]!, layout.cards[j]!)).toBe(false);
      }
    }
  });
});

describe('przesuwana mapa z czterema grami (W-144)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      it(`${String(width)} px, ${label}: trzy pola widać, czwarte odsłania przesunięcie`, () => {
        const layout = layoutMenu(width, 540, insets, 4);
        expect(layout.cards).toHaveLength(4);
        expect(new Set(layout.cards.map((card) => card.y)).size).toBe(1);
        for (const card of layout.cards) expect(card.width).toBeGreaterThanOrEqual(280);
        expect(layout.cards[0]!.x).toBe(layout.safeLeft);
        // Trzy pola po 280 px z odstępami potrzebują 880 px.
        const shown = layout.safeRight - layout.safeLeft >= 880 ? 2 : 1;
        expect(right(layout.cards[shown]!)).toBeLessThanOrEqual(layout.safeRight);
        expect(right(layout.cards[3]!) - layout.scrollMax).toBe(layout.safeRight);

        // Strzałki mieszczą się na ekranie, pod paskiem i nad tabliczkami pól.
        for (const button of [layout.scrollLeft, layout.scrollRight]) {
          expect(button.width).toBeGreaterThanOrEqual(44);
          expect(button.height).toBeGreaterThanOrEqual(44);
          expect(button.x).toBeGreaterThanOrEqual(layout.safeLeft);
          expect(right(button)).toBeLessThanOrEqual(layout.safeRight);
          expect(intersects(button, layout.topBar)).toBe(false);
          expect(bottom(button)).toBeLessThan(layout.cards[0]!.y + layout.cards[0]!.height / 2);
        }

        expect(scrollToCard(layout, 0, 0)).toBe(0);
        expect(scrollToCard(layout, 3, 0)).toBe(layout.scrollMax);
        expect(scrollToCard(layout, 3, layout.scrollMax)).toBe(layout.scrollMax);
      });
    }
  }

  it('mapa zatrzymuje się na początku pola albo na końcu', () => {
    const layout = { scrollMax: 700, cardStep: 340 };
    expect(snapScroll(-50, layout)).toBe(0);
    expect(snapScroll(150, layout)).toBe(0);
    expect(snapScroll(200, layout)).toBe(340);
    expect(snapScroll(690, layout)).toBe(700);
    expect(snapScroll(9000, layout)).toBe(700);
  });

  it('na bardzo szerokim ekranie wszystkie pola widać bez przesuwania', () => {
    const layout = layoutMenu(1600, 540, NO_SAFE_INSETS, 4);
    expect(layout.scrollMax).toBe(0);
    expect(right(layout.cards[3]!)).toBeLessThanOrEqual(layout.safeRight);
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
