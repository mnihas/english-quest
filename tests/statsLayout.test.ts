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
  HINT_LINE_HEIGHT,
  RIGHT_PANEL_WIDTH,
  TILE_MIN_WIDTH,
  RECORD_ROWS,
  WEEK_BAR_EMPTY,
  WEEK_BAR_MAX,
  WEEK_BAR_WIDTH,
  layoutStats,
  weekBarHeight,
} from '../src/systems/statsLayout';

const WIDTHS = [960, 1168, 1280];
const INSETS: Array<[string, SafeAreaInsets]> = [
  ['komputer', NO_SAFE_INSETS],
  ['iPhone 12–14 w poziomie', { top: 0, right: 47, bottom: 21, left: 47 }],
  ['iPhone z wyspą w poziomie', { top: 0, right: 59, bottom: 21, left: 59 }],
];
const WORDS = 39;
/** Najkrótszy, zwykły i najdłuższy rozdział. */
const WORD_COUNTS = [22, 39, 52];

describe('layoutStats (W-110)', () => {
  for (const width of WIDTHS) {
    for (const [label, insets] of INSETS) {
      describe(`${String(width)} px, ${label}`, () => {
        const layout = layoutStats(width, 540, insets, WORDS);

        it('przycisk „Wstecz” i tytuł na górze', () => {
          expect(layout.width).toBe(width);
          expect(layout.height).toBe(540);
          expect(layout.back).toEqual({
            x: insets.left + 12,
            y: insets.top + 12,
            width: 120,
            height: 52,
          });
          expect(layout.achievements.x).toBeGreaterThanOrEqual(layout.title.x + layout.title.width);
          expect(layout.achievements.x + layout.achievements.width).toBe(
            width - insets.right - 12,
          );
          expect(layout.achievements.y + layout.achievements.height).toBeLessThan(
            layout.recordsPanel.y,
          );
          expect(layout.title.x + layout.title.width / 2).toBe(width / 2);
          expect(layout.title.y + layout.title.height / 2).toBe(insets.top + 38);
        });

        it('trzy panele w bezpiecznym obszarze, bez nachodzenia', () => {
          expect(layout.wordsPanel.x).toBe(insets.left + 12);
          expect(layout.wordsPanel.y).toBe(insets.top + 76);
          expect(right(layout.recordsPanel)).toBe(width - insets.right - 12);
          expect(layout.recordsPanel.width).toBe(RIGHT_PANEL_WIDTH);
          expect(layout.recordsPanel.y).toBe(insets.top + 76);
          expect(layout.recordsPanel.height).toBe(206);
          expect(bottom(layout.wordsPanel)).toBe(540 - insets.bottom - 12);
          expect(bottom(layout.weekPanel)).toBe(540 - insets.bottom - 12);
          expect(layout.weekPanel.y).toBe(bottom(layout.recordsPanel) + 12);
          expect(right(layout.wordsPanel)).toBe(layout.recordsPanel.x - 12);
          for (const [a, b] of [
            [layout.wordsPanel, layout.recordsPanel],
            [layout.wordsPanel, layout.weekPanel],
            [layout.recordsPanel, layout.weekPanel],
            [layout.back, layout.title],
            [layout.back, layout.trophies],
            [layout.trophies, layout.title],
            [layout.title, layout.potatoes],
            [layout.potatoes, layout.achievements],
          ] as Array<[Rect, Rect]>) {
            expect(intersects(a, b)).toBe(false);
          }
          for (const panel of [layout.wordsPanel, layout.recordsPanel, layout.weekPanel]) {
            expect(panel.x).toBeGreaterThanOrEqual(insets.left);
            expect(right(panel)).toBeLessThanOrEqual(width - insets.right);
            expect(panel.y).toBeGreaterThanOrEqual(insets.top);
            expect(bottom(panel)).toBeLessThanOrEqual(540 - insets.bottom);
          }
        });

        it('kafelki słówek mieszczą się w panelu, mają wysokość 44–72 px i nie nachodzą', () => {
          expect(layout.tiles.length).toBeGreaterThan(0);
          for (const tile of layout.tiles) {
            expect(tile.height).toBeGreaterThanOrEqual(44);
            expect(tile.height).toBeLessThanOrEqual(72);
            expect(tile.x).toBeGreaterThanOrEqual(layout.wordsPanel.x);
            expect(right(tile)).toBeLessThanOrEqual(right(layout.wordsPanel));
            expect(tile.y).toBeGreaterThanOrEqual(layout.wordsPanel.y);
            expect(bottom(tile)).toBeLessThanOrEqual(bottom(layout.wordsPanel));
            expect(intersects(tile, layout.wordsHeader)).toBe(false);
            expect(intersects(tile, layout.legend)).toBe(false);
            expect(intersects(tile, layout.hint)).toBe(false);
          }
          for (let i = 0; i < layout.tiles.length; i += 1) {
            for (let j = i + 1; j < layout.tiles.length; j += 1) {
              expect(intersects(layout.tiles[i]!, layout.tiles[j]!)).toBe(false);
            }
          }
          expect(intersects(layout.wordsHeader, layout.legend)).toBe(false);
          expect(intersects(layout.legend, layout.hint)).toBe(false);
          expect(layout.hint.height).toBe(HINT_LINE_HEIGHT * 2);
        });

        it('legenda i podpowiedź mieszczą się w panelu słówek', () => {
          expect(layout.legend.x).toBe(layout.wordsPanel.x + 14);
          expect(layout.legend.width).toBe(layout.wordsPanel.width - 28);
          expect(layout.hint.x).toBe(layout.wordsPanel.x + 14);
          expect(layout.hint.width).toBe(
            layout.wordsPanel.width - 28 - (layout.pager === null ? 0 : 76),
          );
          expect(bottom(layout.hint)).toBe(bottom(layout.wordsPanel) - 8);
        });

        it('każdy kafelek jest na dokładnie jednej stronie (W-119)', () => {
          for (const count of WORD_COUNTS) {
            const { pageCount } = layoutStats(width, 540, insets, count);
            const shown: number[] = [];
            for (let page = 0; page < pageCount; page += 1) {
              const l = layoutStats(width, 540, insets, count, page);
              expect(l.page).toBe(page);
              expect(l.pageCount).toBe(pageCount);
              expect(l.tiles.length).toBeGreaterThan(0);
              l.tiles.forEach((tile, index) => {
                shown.push(l.firstTile + index);
                expect(tile.width).toBeGreaterThanOrEqual(TILE_MIN_WIDTH);
                expect(tile.height).toBeGreaterThanOrEqual(44);
                expect(right(tile)).toBeLessThanOrEqual(right(l.wordsPanel) - 14);
                expect(bottom(tile)).toBeLessThanOrEqual(l.hint.y);
              });
            }
            expect(shown).toEqual(Array.from({ length: count }, (_, index) => index));
            // Numer strony spoza zakresu (np. po obróceniu ekranu) daje ostatnią.
            expect(layoutStats(width, 540, insets, count, 99).page).toBe(pageCount - 1);
          }
        });

        it('strzałki rozdziału i przycisk strony są duże i nie nachodzą (W-119)', () => {
          const { previousChapter, chapterTitle, nextChapter, pager } = layout;
          for (const button of [previousChapter, nextChapter]) {
            expect(button.width).toBeGreaterThanOrEqual(44);
            expect(button.height).toBeGreaterThanOrEqual(44);
            expect(intersects(button, layout.legend)).toBe(false);
          }
          expect(chapterTitle.x).toBe(right(previousChapter));
          expect(nextChapter.x).toBe(right(chapterTitle));
          // Nazwa zestawu i „Opanowane 52 z 52” (VT323 26 px) mieszczą się obok siebie.
          expect(chapterTitle.width).toBeGreaterThanOrEqual(10 * 26 * 0.4 + 4);
          expect(right(layout.wordsHeader) - right(nextChapter)).toBeGreaterThanOrEqual(
            17 * 26 * 0.4 + 4,
          );
          expect(pager === null).toBe(layout.pageCount === 1);
          if (pager !== null) {
            expect(pager.height).toBeGreaterThanOrEqual(44);
            expect(right(pager)).toBe(right(layout.wordsPanel) - 14);
            expect(bottom(pager)).toBeLessThanOrEqual(bottom(layout.wordsPanel));
            expect(intersects(pager, layout.hint)).toBe(false);
            for (const tile of layout.tiles) expect(intersects(tile, pager)).toBe(false);
          }
        });

        it('rekordy mają cztery rzędy w panelu', () => {
          expect(layout.recordRows).toHaveLength(RECORD_ROWS);
          for (const row of layout.recordRows) {
            expect(row.x).toBeGreaterThanOrEqual(layout.recordsPanel.x);
            expect(right(row)).toBeLessThanOrEqual(right(layout.recordsPanel));
            expect(row.y).toBeGreaterThanOrEqual(bottom(layout.recordsTitle));
            expect(bottom(row)).toBeLessThanOrEqual(bottom(layout.recordsPanel));
          }
          for (let i = 0; i < layout.recordRows.length; i += 1) {
            for (let j = i + 1; j < layout.recordRows.length; j += 1) {
              expect(intersects(layout.recordRows[i]!, layout.recordRows[j]!)).toBe(false);
            }
          }
          expect(intersects(layout.recordsTitle, layout.recordRows[0]!)).toBe(false);
        });

        it('tydzień ma siedem słupków szerokości 32 i miejsce na liczby oraz dni', () => {
          expect(layout.weekSlots).toHaveLength(7);
          for (const slot of layout.weekSlots) {
            expect(slot.width).toBe(WEEK_BAR_WIDTH);
            expect(slot.x).toBeGreaterThanOrEqual(layout.weekPanel.x);
            expect(right(slot)).toBeLessThanOrEqual(right(layout.weekPanel));
            expect(slot.y).toBeGreaterThanOrEqual(bottom(layout.weekTotal));
            expect(bottom(slot)).toBeLessThanOrEqual(bottom(layout.weekPanel));
            expect(slot.y).toBeGreaterThanOrEqual(layout.weekCountMaxY);
          }
          expect(layout.weekDayLabelY).toBeGreaterThan(layout.weekBarBaseY);
          expect(layout.weekBarBaseY - layout.weekCountMaxY).toBeGreaterThanOrEqual(
            WEEK_BAR_MAX + 22,
          );
          for (let i = 0; i < layout.weekSlots.length; i += 1) {
            for (let j = i + 1; j < layout.weekSlots.length; j += 1) {
              expect(intersects(layout.weekSlots[i]!, layout.weekSlots[j]!)).toBe(false);
            }
          }
          expect(intersects(layout.weekTitle, layout.weekTotal)).toBe(false);
        });
      });
    }
  }

  it('w 960×540 bez marginesów panele są dokładnie jak w UI.md', () => {
    const layout = layoutStats(960, 540, NO_SAFE_INSETS, WORDS);
    expect(layout.back).toEqual({ x: 12, y: 12, width: 120, height: 52 });
    expect(layout.wordsPanel).toEqual({ x: 12, y: 76, width: 614, height: 452 });
    expect(layout.recordsPanel).toEqual({ x: 638, y: 76, width: 310, height: 206 });
    expect(layout.weekPanel).toEqual({ x: 638, y: 294, width: 310, height: 234 });
  });

  it('w 960×540 jest 5 kolumn kafelków o szerokości co najmniej 106 px', () => {
    const layout = layoutStats(960, 540, NO_SAFE_INSETS, WORDS);
    expect(layout.columns).toBe(5);
    expect(layout.tileWidth).toBeGreaterThanOrEqual(TILE_MIN_WIDTH);
    expect(layout.rows).toBe(6);
    expect(layout.tiles).toHaveLength(30);
    expect(layout.pageCount).toBe(2);
    expect(layout.tiles[1]!.x).toBeGreaterThan(layout.tiles[0]!.x);
    expect(layout.tiles[5]!.y).toBeGreaterThan(layout.tiles[0]!.y);
  });

  it('na szerszym ekranie (1280) kafelki rosną do 72 px', () => {
    const narrow = layoutStats(960, 540, NO_SAFE_INSETS, 29);
    const wide = layoutStats(1280, 540, NO_SAFE_INSETS, 29);
    expect(wide.tileHeight).toBeGreaterThan(narrow.tileHeight);
    expect(wide.tileHeight).toBe(72);
    expect(wide.rows).toBeLessThan(narrow.rows);
  });
});

describe('weekBarHeight (W-110)', () => {
  it('pusty dzień ma 3 px, najwyższy 84 px, reszta w proporcji', () => {
    expect(weekBarHeight(0, 10)).toBe(WEEK_BAR_EMPTY);
    expect(weekBarHeight(0, 0)).toBe(WEEK_BAR_EMPTY);
    expect(weekBarHeight(10, 10)).toBe(WEEK_BAR_MAX);
    expect(weekBarHeight(5, 10)).toBe(42);
    expect(weekBarHeight(1, 100)).toBe(WEEK_BAR_EMPTY);
    expect(weekBarHeight(100, 10)).toBe(WEEK_BAR_MAX);
  });
});
